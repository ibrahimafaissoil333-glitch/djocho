"""Sécurité commune : en-têtes, requêtes JSON du même site, sessions, limites d'essais."""
import json
import logging
from datetime import timedelta
from functools import wraps

from django.db import connection
from django.http import JsonResponse
from django.utils import timezone

from .models import Compte, Session
from .outils import Refus, nouveau_jeton, sha256

log = logging.getLogger("django")

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; "
       "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")


class EnTetesDeSecurite:
    """Les mêmes protections que sur l'hébergeur, pour chaque réponse de Django."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        r = self.get_response(request)
        r.setdefault("Content-Security-Policy", CSP)
        r.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(self), payment=()")
        r.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        r.setdefault("X-Frame-Options", "DENY")
        return r


def api(*methodes):
    """Enveloppe des vues API : méthodes permises, pas de cache, erreurs propres en JSON."""
    def deco(vue):
        @wraps(vue)
        def enveloppe(request, *a, **k):
            if request.method not in methodes:
                r = JsonResponse({"error": "méthode non autorisée"}, status=405)
                r["Allow"] = ", ".join(methodes)
            else:
                try:
                    r = vue(request, *a, **k)
                except Refus as e:
                    corps = {"error": str(e)}
                    if e.besoin_code:
                        corps["need_code"] = True
                    r = JsonResponse(corps, status=e.statut)
                except Exception:
                    log.exception("erreur serveur")
                    r = JsonResponse({"error": "erreur serveur"}, status=500)
            r.setdefault("Cache-Control", "no-store")
            return r
        return enveloppe
    return deco


def corps_json(request):
    """Écritures : JSON obligatoire et même origine. Un autre site ne peut rien envoyer à notre place."""
    if "application/json" not in request.headers.get("Content-Type", ""):
        raise Refus("format de requête invalide")
    origine = request.headers.get("Origin")
    if origine:
        from urllib.parse import urlsplit
        try:
            hote_origine = urlsplit(origine).netloc
        except ValueError:
            hote_origine = ""
        if hote_origine != request.get_host():
            raise Refus("origine refusée", 403)
    try:
        b = json.loads(request.body or b"null")
    except (ValueError, UnicodeDecodeError):
        b = None
    if not isinstance(b, dict):
        raise Refus("requête invalide")
    return b


def ip_client(request):
    h = request.headers.get("X-Forwarded-For") or request.headers.get("X-Real-Ip") or ""
    return h.split(",")[0].strip()[:64]


# ---- Sessions : un jeton aléatoire dans un cookie HttpOnly ; la base ne garde que son empreinte.
COOKIE = "djocho_session"
JOURS = 30


def ouvrir_session(reponse, compte_id):
    jeton = nouveau_jeton(32)
    Session.objects.create(token_hash=sha256(jeton), compte_id=compte_id,
                           expires_at=timezone.now() + timedelta(days=JOURS))
    reponse.set_cookie(COOKIE, jeton, max_age=JOURS * 86400, path="/", secure=True, httponly=True, samesite="Lax")


def compte_connecte(request):
    jeton = request.COOKIES.get(COOKIE)
    if not jeton or len(jeton) > 100:
        return None
    s = (Session.objects.select_related("compte")
         .filter(token_hash=sha256(jeton), expires_at__gt=timezone.now()).first())
    return s.compte if s else None


def fermer_session(request, reponse):
    jeton = request.COOKIES.get(COOKIE)
    if jeton:
        Session.objects.filter(token_hash=sha256(jeton)).delete()
    reponse.set_cookie(COOKIE, "", max_age=0, path="/", secure=True, httponly=True, samesite="Lax")


# ---- Essais ratés (tables sans clé primaire : SQL paramétré, jamais de texte collé dans la requête)
def sql(requete, params=()):
    with connection.cursor() as c:
        c.execute(requete, params)
        return c.fetchall() if c.description else None


def essais_compte(cle, minutes):
    return sql("select count(*) from app_login_fail where email = %s and at > now() - make_interval(mins => %s)",
               [cle, minutes])[0][0]


def noter_essai_compte(*cles):
    for cle in cles:
        sql("insert into app_login_fail (email) values (%s)", [cle])
