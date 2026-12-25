"""Les sorties d'un organisateur : il ne voit et ne gère que les siennes,
et c'est lui seul qui connaît (et peut changer) le code d'accès de chacune."""
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import F
from django.http import JsonResponse
from django.utils import timezone

from .models import Element, Sortie
from .outils import (TYPES, TYPES_JSON, Refus, date_sortie, details_type, euros, identifiant, lien_https,
                     nouveau_code, nouveau_lien, texte)
from .securite import api, compte_connecte, corps_json, sql


def type_de(v):
    if not isinstance(v, str) or v not in TYPES:
        raise Refus("type de sortie inconnu")
    return v


@api("GET")
def types(request):
    """Liste publique des types de sortie (aucune donnée privée)."""
    r = JsonResponse({"types": TYPES_JSON["public"]})
    r["Cache-Control"] = "public, max-age=300"
    return r


@api("GET", "POST")
def events(request):
    compte = compte_connecte(request)
    if not compte:
        raise Refus("connecte-toi d'abord", 401)

    if request.method == "GET":
        lignes = sql("""
            select e.id::text, e.slug, e.access_code, e.titre, e.date_event, e.lieu, e.type,
                   (select count(*)::int from event_items i where i.event_id = e.id),
                   (select coalesce(sum(1 + p.accompagnants), 0)::int from event_participants p where p.event_id = e.id)
              from events e where e.owner_id = %s order by e.created_at desc""", [compte.id])
        cles = ["id", "slug", "access_code", "titre", "date_event", "lieu", "type", "nb_items", "nb_pers"]
        return JsonResponse({"user": {"name": compte.name, "email": compte.email, "avatar": compte.avatar},
                             "events": [dict(zip(cles, l)) for l in lignes]})

    b = corps_json(request)
    action = b.get("action")

    if action == "create":
        titre = texte(b.get("titre"), 80, "Titre", True)
        t = type_de(b.get("type") or "autre")
        det = details_type(t, b.get("details"))
        if Sortie.objects.filter(owner=compte).count() >= 50:
            raise Refus("50 sorties maximum par compte")
        champs = dict(owner=compte, titre=titre, date_event=date_sortie(b.get("date_event")),
                      lieu=texte(b.get("lieu"), 120, "Lieu"), infos=texte(b.get("infos"), 500, "Message"),
                      type=t, rdv=texte(b.get("rdv"), 160, "Point de rencontre"), details=det)
        for _ in range(5):
            try:
                with transaction.atomic():
                    s = Sortie.objects.create(slug=nouveau_lien(), access_code=nouveau_code(), **champs)
                    if b.get("suggest"):
                        # La liste proposée pour ce type (l'organisateur peut ensuite enlever ou ajouter).
                        maintenant = timezone.now()
                        Element.objects.bulk_create([
                            Element(sortie=s, categorie=c, nom=n, quantite=q,
                                    created_at=maintenant + timedelta(milliseconds=o),
                                    updated_at=maintenant)
                            for o, (c, n, q) in enumerate(TYPES[t]["suggest"])])
                return JsonResponse({"slug": s.slug, "code": s.access_code})
            except IntegrityError:
                continue   # lien déjà pris (très rare) : on en tire un autre
        raise Refus("réessaie", 500)

    id_ = identifiant(b.get("id"))
    mes = Sortie.objects.filter(id=id_, owner=compte)

    if action == "update":
        t = type_de(b.get("type"))
        det = details_type(t, b.get("details"))
        n = mes.update(titre=texte(b.get("titre"), 80, "Titre") or "DJOCHO",
                       date_event=date_sortie(b.get("date_event")), lieu=texte(b.get("lieu"), 120, "Lieu"),
                       infos=texte(b.get("infos"), 500, "Message"), type=t,
                       rdv=texte(b.get("rdv"), 160, "Point de rencontre"), details=det,
                       rev=F("rev") + 1, updated_at=timezone.now())
        if not n:
            raise Refus("sortie introuvable", 404)
        return JsonResponse({"ok": True})

    if action == "setPay":
        # Cotisation : pour quoi, combien par personne, et le lien où payer.
        # Si le lien change, la date est notée et montrée aux invités (contre les fraudes).
        lien = lien_https(b.get("pay_link"))
        label = texte(b.get("pay_label"), 80, "Cotisation")
        part = euros(b.get("pay_part"), "Montant")
        with transaction.atomic():
            s = mes.select_for_update().first()
            if not s:
                raise Refus("sortie introuvable", 404)
            if s.pay_link != lien:
                s.pay_link_at = timezone.now() if lien else None
            s.pay_label, s.pay_part, s.pay_link = label, part, lien
            s.rev += 1
            s.updated_at = timezone.now()
            s.save(update_fields=["pay_label", "pay_part", "pay_link", "pay_link_at", "rev", "updated_at"])
        return JsonResponse({"ok": True})

    if action == "newCode":
        # Nouveau code : l'ancien ne marche plus (utile si le code a circulé).
        code = nouveau_code()
        with transaction.atomic():
            if not mes.update(access_code=code, rev=F("rev") + 1, updated_at=timezone.now()):
                raise Refus("sortie introuvable", 404)
            sql("delete from event_code_fail where event_id = %s", [id_])
        return JsonResponse({"code": code})

    if action == "delete":
        # PostgreSQL efface aussi la liste, les réponses et les paiements de la sortie (cascade).
        n = sql("delete from events where id = %s and owner_id = %s returning id", [id_, compte.id])
        if not n:
            raise Refus("sortie introuvable", 404)
        return JsonResponse({"ok": True})

    raise Refus("action inconnue")
