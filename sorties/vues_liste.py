"""La liste d'UNE sortie, retrouvée par son lien unique.

Les invités n'ont pas besoin de compte, mais il leur faut le lien ET le code d'accès
à 6 chiffres donné par l'organisateur. L'organisateur connecté passe sans code.
Aucune requête ne peut lire ou modifier une autre sortie que celle du lien :
chaque lecture et chaque écriture est filtrée par la sortie (sortie_id).
"""
import re
import uuid
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.db.models import BooleanField, ExpressionWrapper, F, Q
from django.http import JsonResponse
from django.utils import timezone

from .models import Element, Paiement, Participant, Sortie
from .outils import (TYPES, Refus, entier, euros, identifiant, image, lien_https, lien_unique, memes,
                     nouveau_jeton, sha256, texte)
from .securite import api, compte_connecte, corps_json, ip_client, sql

MODES = ["", "train", "metro", "bus", "tram", "voiture", "covoiturage", "taxi", "velo", "pied", "avion"]
STATUTS = ["oui", "peutetre", "non"]


def rubriques(type_):
    return (TYPES.get(type_) or TYPES["autre"])["cats"]


def adresse(v):
    """Du texte (« Gare Saint-Lazare »), une position (« 48.87, 2.32 ») ou un lien https de position."""
    s = texte(v, 300, "Adresse")
    if re.match(r"^[a-z][a-z0-9+.-]*:", s, re.I) or "://" in s:
        u = lien_https(s)
        if len(u) > 160:
            raise Refus("lien de position trop long (160 caractères max)")
        return u
    if len(s) > 160:
        raise Refus("Adresse trop longue (160 caractères max)")
    return s


def statut_de(v):
    if v not in STATUTS:
        raise Refus("réponse invalide")
    return v


def membres(v):
    """Joueurs d'une équipe : prénoms séparés par des virgules (30 max)."""
    liste = [x.strip() for x in texte(v, 1000, "Joueurs").split(",") if x.strip()]
    if len(liste) > 30:
        raise Refus("30 joueurs maximum par équipe")
    if any(len(n) > 40 for n in liste):
        raise Refus("prénom trop long")
    out = ", ".join(liste)
    if len(out) > 400:
        raise Refus("liste de joueurs trop longue")
    return out


def trouver_sortie(s):
    sortie = Sortie.objects.filter(slug=lien_unique(s)).only("id", "owner", "rev", "access_code", "type").first()
    if not sortie:
        raise Refus("cette sortie n'existe pas ou a été supprimée", 404)
    return sortie


def verifier_acces(request, sortie):
    """Porte d'entrée : organisateur connecté, ou bon code d'accès.
    Trop d'essais ratés = blocage 15 minutes (10 par appareil, 100 pour la sortie entière)."""
    compte = compte_connecte(request)
    if compte and compte.id == sortie.owner_id:
        return compte
    code = request.headers.get("X-Code-Acces", "").strip()[:12]
    ip = ip_client(request)
    moi, tous = sql("""select count(*) filter (where ip = %s), count(*) from event_code_fail
                       where event_id = %s and at > now() - interval '15 minutes'""", [ip, sortie.id])[0]
    if moi >= 10 or tous >= 100:
        raise Refus("trop d'essais, réessaie dans 15 minutes", 429)
    if not code:
        raise Refus("code d'accès requis", 403, besoin_code=True)
    if not memes(code, sortie.access_code):
        with transaction.atomic():
            sql("insert into event_code_fail (event_id, ip) values (%s, %s)", [sortie.id, ip])
            sql("delete from event_code_fail where at < now() - interval '1 day'")
        raise Refus("code d'accès incorrect", 403, besoin_code=True)
    return compte


def nombre(d):
    return float(d) if d is not None else None


def instantane(sortie, compte):
    """Tout ce qu'il faut pour afficher la liste, lu d'un seul coup (même transaction)."""
    with transaction.atomic():
        e = Sortie.objects.select_related("owner").get(id=sortie.id)
        elements = list(Element.objects.filter(sortie_id=sortie.id).order_by("created_at", "id")
                        .defer("photo")
                        .annotate(has_photo=ExpressionWrapper(Q(photo__isnull=False), output_field=BooleanField())))
        gens = list(Participant.objects.filter(sortie_id=sortie.id).order_by("created_at", "id")
                    .values("id", "nom", "accompagnants", "statut"))
        paiements = list(Paiement.objects.filter(sortie_id=sortie.id).order_by("created_at", "id")
                         .values("id", "nom", "montant"))
    est_organisateur = bool(compte) and compte.id == sortie.owner_id
    event = {
        "id": str(e.id), "titre": e.titre, "date_event": e.date_event, "lieu": e.lieu, "infos": e.infos,
        "type": e.type, "rdv": e.rdv, "details": e.details, "pay_label": e.pay_label,
        "pay_part": nombre(e.pay_part), "pay_link": e.pay_link,
        "pay_link_at": e.pay_link_at.isoformat().replace("+00:00", "Z") if e.pay_link_at else None,
        "is_owner": est_organisateur,
        # Qui organise : prénom et photo de profil (montrés au groupe), jamais l'email.
        "owner_name": e.owner.name, "owner_avatar": e.owner.avatar,
    }
    if est_organisateur:
        event["access_code"] = sortie.access_code   # le code n'est montré qu'à l'organisateur
    event["cats"] = rubriques(e.type)
    items = [{
        "id": str(i.id), "categorie": i.categorie, "nom": i.nom, "quantite": i.quantite,
        "montant": nombre(i.montant), "valide": i.valide, "checked_by": i.checked_by,
        "added_by": i.added_by, "photo_by": i.photo_by, "lien": i.lien, "note": i.note, "heure": i.heure,
        "adresse": i.adresse, "mode": i.mode, "membres": i.membres, "has_photo": bool(i.has_photo),
        "photo_v": str(int(Decimal(str(i.updated_at.timestamp())).quantize(Decimal("1"), ROUND_HALF_UP))),
    } for i in elements]
    for p in gens:
        p["id"] = str(p["id"])
    for p in paiements:
        p["id"], p["montant"] = str(p["id"]), nombre(p["montant"])
    return {"rev": int(e.rev), "items": items, "participants": gens, "payments": paiements, "event": event}


def ecrire(sortie, b, organisateur):
    """Prépare une écriture. Renvoie (fonction qui écrit, réponse en plus).
    L'écriture part ensuite dans la même transaction que le compteur de version (rev)."""
    E = sortie.id
    action = b.get("action")
    maintenant = timezone.now()
    de_la_sortie = lambda modele, id_: modele.objects.filter(id=identifiant(id_), sortie_id=E)

    if action == "addItem":
        if b.get("categorie") not in rubriques(sortie.type):
            raise Refus("rubrique inconnue")
        nom = texte(b.get("nom"), 120, "Nom", True)
        if Element.objects.filter(sortie_id=E).count() >= 500:
            raise Refus("liste pleine (500 lignes max)")
        par = texte(b.get("by"), 40, "Nom")   # qui ajoute (prénom et nom donnés par la personne)
        return (lambda: Element.objects.create(sortie_id=E, categorie=b["categorie"], nom=nom, added_by=par)), None

    if action == "toggleItem":
        valide = bool(b.get("valide"))
        par = texte(b.get("by"), 40, "Prénom", True) if valide else ""
        q = de_la_sortie(Element, b.get("id"))
        return (lambda: q.update(valide=valide, checked_by=par, updated_at=maintenant)), None

    if action == "updateItem":
        try:
            m = Decimal(str(b.get("montant"))) if isinstance(b.get("montant"), (int, float, str)) and str(b.get("montant")).strip() else Decimal(0)
            if not m.is_finite():
                m = Decimal(0)
        except Exception:
            m = Decimal(0)
        montant = m.quantize(Decimal("0.01"), ROUND_HALF_UP)
        if montant < 0 or montant > 100000:
            raise Refus("montant invalide")
        lien = lien_https(b.get("lien"))   # preuve (billets, réservation…) : https uniquement
        mode = b.get("mode") or ""
        if mode not in MODES:
            raise Refus("type de transport inconnu")
        champs = dict(nom=texte(b.get("nom"), 120, "Nom", True), quantite=texte(b.get("quantite"), 60, "Quantité"),
                      montant=montant, lien=lien, note=texte(b.get("note"), 200, "Détails"),
                      heure=texte(b.get("heure"), 30, "Heure"), adresse=adresse(b.get("adresse")), mode=mode,
                      membres=membres(b.get("membres")), updated_at=maintenant)
        q = de_la_sortie(Element, b.get("id"))
        return (lambda: q.update(**champs)), None

    if action == "deleteItem":
        q = de_la_sortie(Element, b.get("id"))
        return (lambda: q.delete()), None

    if action == "setPhoto":
        # photo à null = retirer la photo ; 150 photos au maximum par sortie
        id_ = identifiant(b.get("id"))
        photo = b.get("photo")
        if photo is not None:
            n = Element.objects.filter(sortie_id=E, photo__isnull=False).exclude(id=id_).count()
            if n >= 150:
                raise Refus("trop de photos dans cette sortie (150 max)")
            photo = image(photo, 400000)
        par = "" if photo is None else texte(b.get("by"), 40, "Nom")
        q = Element.objects.filter(id=id_, sortie_id=E)
        return (lambda: q.update(photo=photo, photo_by=par, updated_at=maintenant)), None

    if action == "addParticipant":
        # Chacun répond « je viens », « pas sûr » ou « je ne viens pas ». Il reçoit un jeton secret
        # (gardé sur son téléphone) qui lui permet, à lui seul, de changer sa réponse plus tard.
        nom = texte(b.get("nom"), 40, "Prénom", True)
        statut = statut_de(b.get("statut") or "oui")
        acc = entier(b.get("accompagnants"), 0, 50) if statut == "oui" else 0
        if Participant.objects.filter(sortie_id=E).count() >= 200:
            raise Refus("trop de participants (200 max)")
        id_, jeton = uuid.uuid4(), nouveau_jeton()
        return ((lambda: Participant.objects.create(id=id_, sortie_id=E, nom=nom, accompagnants=acc,
                                                     statut=statut, secret_hash=sha256(jeton))),
                {"participant": {"id": str(id_), "token": jeton}})

    if action == "setStatut":
        id_ = identifiant(b.get("id"))
        statut = statut_de(b.get("statut"))
        acc = entier(b.get("accompagnants"), 0, 50) if statut == "oui" else 0
        if not organisateur:
            p = Participant.objects.filter(id=id_, sortie_id=E).only("secret_hash").first()
            if not p or not memes(p.secret_hash, sha256("" if b.get("token") is None else b.get("token"))):
                raise Refus("tu ne peux changer que ta propre réponse", 403)
        q = Participant.objects.filter(id=id_, sortie_id=E)
        return (lambda: q.update(statut=statut, accompagnants=acc)), None

    if action == "deleteParticipant":
        # Retirer quelqu'un de la sortie : réservé à l'organisateur.
        if not organisateur:
            raise Refus("seul l'organisateur peut retirer quelqu'un", 403)
        q = de_la_sortie(Participant, b.get("id"))
        return (lambda: q.delete()), None

    # Cotisation : seul l'organisateur confirme qu'il a reçu l'argent.
    if action == "addPayment":
        if not organisateur:
            raise Refus("seul l'organisateur peut confirmer un paiement", 403)
        nom = texte(b.get("nom"), 40, "Prénom", True)
        montant = euros(b.get("montant"), "Montant")
        if not montant > 0:
            raise Refus("indique le montant reçu")
        if Paiement.objects.filter(sortie_id=E).count() >= 500:
            raise Refus("trop de paiements (500 max)")
        return (lambda: Paiement.objects.create(sortie_id=E, nom=nom, montant=montant)), None

    if action == "deletePayment":
        if not organisateur:
            raise Refus("seul l'organisateur peut modifier la cotisation", 403)
        q = de_la_sortie(Paiement, b.get("id"))
        return (lambda: q.delete()), None

    raise Refus("action inconnue")


@api("GET", "POST")
def djocho(request):
    if request.method == "GET":
        q = request.GET
        sortie = trouver_sortie(q.get("e"))
        compte = verifier_acces(request, sortie)
        if q.get("photo"):
            e = Element.objects.filter(id=identifiant(q.get("photo")), sortie_id=sortie.id).only("photo").first()
            return JsonResponse({"data": e.photo if e else None})
        try:
            connu = float(q.get("rev"))
        except (TypeError, ValueError):
            connu = None
        if connu is not None and connu >= 0 and connu == int(sortie.rev):
            return JsonResponse({"rev": int(connu), "changed": False})
        return JsonResponse(instantane(sortie, compte))

    b = corps_json(request)
    sortie = trouver_sortie(b.get("e"))
    compte = verifier_acces(request, sortie)
    faire, en_plus = ecrire(sortie, b, bool(compte) and compte.id == sortie.owner_id)
    with transaction.atomic():
        faire()
        Sortie.objects.filter(id=sortie.id).update(rev=F("rev") + 1)
    return JsonResponse({"ok": True, **(en_plus or {})})
