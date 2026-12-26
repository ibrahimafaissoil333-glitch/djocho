"""Comptes organisateurs : inscription, connexion, déconnexion, « qui suis-je », mot de passe oublié."""
import hashlib
import re
import secrets

from django.db import IntegrityError, transaction
from django.http import JsonResponse

from .courriel import envoi_possible, envoyer_lien_oubli
from .models import Compte, Session
from .outils import Refus, empreinte_mdp, image, texte, verifier_mdp
from .securite import (api, compte_connecte, corps_json, essais_compte, fermer_session, ip_client,
                       noter_essai_compte, ouvrir_session, sql)

EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

# Empreinte factice (mot de passe aléatoire jamais utilisé) : la réponse prend le même temps,
# que l'email existe ou non. Un pirate ne peut pas deviner quels emails ont un compte.
FACTICE = empreinte_mdp(secrets.token_urlsafe(18))


def profil(c):
    return {"name": c.name, "email": c.email, "avatar": c.avatar}


def email_propre(v):
    e = texte(v, 200, "Email", True).lower()
    if not EMAIL.match(e):
        raise Refus("email invalide")
    return e


def mot_de_passe(v):
    if not isinstance(v, str) or len(v) < 8:
        raise Refus("mot de passe trop court (8 caractères min)")
    if len(v) > 200:
        raise Refus("mot de passe trop long")
    return v


@api("GET", "POST")
def auth(request):
    if request.method == "GET":
        c = compte_connecte(request)
        return JsonResponse({"user": profil(c) if c else None, "oubli": envoi_possible()})

    b = corps_json(request)
    ip = ip_client(request)
    action = b.get("action")

    if action == "signup":
        # Anti-robots : 10 comptes par heure et par appareil au maximum.
        if essais_compte("signup:" + ip, 60) >= 10:
            raise Refus("trop de comptes créés, réessaie plus tard", 429)
        noter_essai_compte("signup:" + ip)
        nom = texte(b.get("name"), 40, "Prénom", True)
        email = email_propre(b.get("email"))
        empreinte = empreinte_mdp(mot_de_passe(b.get("password")))
        try:
            with transaction.atomic():
                c = Compte.objects.create(email=email, name=nom, empreinte=empreinte)
        except IntegrityError:
            raise Refus("un compte existe déjà avec cet email", 409)
        r = JsonResponse({"user": profil(c)})
        ouvrir_session(r, c.id)
        return r

    if action == "login":
        email = email_propre(b.get("email"))
        mdp = b.get("password")[:200] if isinstance(b.get("password"), str) else ""
        if essais_compte(email, 15) >= 8 or essais_compte("ip:" + ip, 15) >= 30:
            raise Refus("trop d'essais, réessaie dans 15 minutes", 429)
        c = Compte.objects.filter(email=email).first()
        ok = verifier_mdp(mdp, c.empreinte if c else FACTICE)
        if not c or not ok:
            with transaction.atomic():
                noter_essai_compte(email, "ip:" + ip)
            raise Refus("email ou mot de passe incorrect", 401)
        sql("delete from app_login_fail where email = %s", [email])
        sql("delete from app_sessions where expires_at < now()")
        sql("delete from app_login_fail where at < now() - interval '1 day'")
        r = JsonResponse({"user": profil(c)})
        ouvrir_session(r, c.id)
        return r

    if action == "profile":
        # Mon profil : prénom et photo (la photo est vue par les invités de mes sorties).
        c = compte_connecte(request)
        if not c:
            raise Refus("connecte-toi d'abord", 401)
        champs = []
        if "name" in b:
            c.name = texte(b.get("name"), 40, "Prénom", True)
            champs.append("name")
        if "avatar" in b:
            c.avatar = None if b.get("avatar") is None else image(b.get("avatar"), 150000)
            champs.append("avatar")
        if champs:
            c.save(update_fields=champs)
        return JsonResponse({"user": profil(c)})

    if action in ("changePassword", "changeEmail", "deleteAccount"):
        # Réglages sensibles : il faut être connecté ET redonner son mot de passe actuel.
        c = compte_connecte(request)
        if not c:
            raise Refus("connecte-toi d'abord", 401)
        if essais_compte("compte:" + str(c.id), 15) >= 8:
            raise Refus("trop d'essais, réessaie dans 15 minutes", 429)
        mdp = b.get("password")[:200] if isinstance(b.get("password"), str) else ""
        if not verifier_mdp(mdp, c.empreinte):
            noter_essai_compte("compte:" + str(c.id))
            raise Refus("mot de passe actuel incorrect", 403)

        if action == "changePassword":
            c.empreinte = empreinte_mdp(mot_de_passe(b.get("new_password")))
            with transaction.atomic():
                c.save(update_fields=["empreinte"])
                Session.objects.filter(compte=c).delete()   # déconnecte tous les autres appareils
            r = JsonResponse({"user": profil(c)})
            ouvrir_session(r, c.id)                        # on reste connecté sur celui-ci
            return r

        if action == "changeEmail":
            email = email_propre(b.get("email"))
            if Compte.objects.filter(email=email).exclude(id=c.id).exists():
                raise Refus("un compte existe déjà avec cet email", 409)
            c.email = email
            c.save(update_fields=["email"])
            return JsonResponse({"user": profil(c)})

        # Supprimer le compte : ses sorties, leurs listes, réponses et paiements partent avec (cascade).
        with transaction.atomic():
            sql("delete from app_users where id = %s", [c.id])
        r = JsonResponse({"ok": True})
        fermer_session(request, r)
        return r

    if action == "forgot":
        # Mot de passe oublié : on envoie un lien par email, valable 30 minutes, utilisable une fois.
        # La réponse est toujours la même : on ne dit jamais si l'email a un compte ou non.
        if not envoi_possible():
            raise Refus("cette fonction n'est pas encore disponible", 503)
        email = email_propre(b.get("email"))
        if essais_compte("oubli:" + ip, 60) >= 5 or essais_compte("oubli:" + email, 60) >= 3:
            raise Refus("trop de demandes, réessaie dans une heure", 429)
        noter_essai_compte("oubli:" + ip, "oubli:" + email)
        c = Compte.objects.filter(email=email).first()
        if c:
            jeton = secrets.token_urlsafe(32)
            sql("delete from password_resets where user_id = %s or expires_at < now()", [c.id])
            sql("insert into password_resets (token_hash, user_id, expires_at) values (%s, %s, now() + interval '30 minutes')",
                [hashlib.sha256(jeton.encode()).hexdigest(), c.id])
            envoyer_lien_oubli(c.email, c.name, jeton, b.get("lang"))
        return JsonResponse({"ok": True})

    if action == "reset":
        # Nouveau mot de passe avec le lien reçu par email.
        if essais_compte("reset:" + ip, 15) >= 20:
            raise Refus("trop d'essais, réessaie dans 15 minutes", 429)
        jeton = b.get("token") if isinstance(b.get("token"), str) else ""
        nouveau = empreinte_mdp(mot_de_passe(b.get("new_password")))
        ligne = sql("""delete from password_resets where token_hash = %s and expires_at > now()
                       returning user_id""", [hashlib.sha256(jeton[:100].encode()).hexdigest()])
        if not ligne:
            noter_essai_compte("reset:" + ip)
            raise Refus("ce lien n'est plus valable : redemande un email", 400)
        c = Compte.objects.filter(id=ligne[0][0]).first()
        if not c:
            raise Refus("ce lien n'est plus valable : redemande un email", 400)
        c.empreinte = nouveau
        with transaction.atomic():
            c.save(update_fields=["empreinte"])
            Session.objects.filter(compte=c).delete()      # tous les appareils sont déconnectés
            sql("delete from app_login_fail where email = %s", [c.email])
        r = JsonResponse({"user": profil(c)})
        ouvrir_session(r, c.id)
        return r

    if action == "logout":
        r = JsonResponse({"ok": True})
        fermer_session(request, r)
        return r

    raise Refus("action inconnue")
