"""Réglages Django de Djocho.

Aucun secret n'est écrit ici : l'adresse de la base (DATABASE_URL) et la clé Django
(DJANGO_SECRET_KEY) viennent des variables d'environnement de l'hébergeur.
"""
import os
import secrets
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent.parent

# Djocho n'utilise ni sessions Django ni formulaires signés : sans clé fournie, une clé
# aléatoire (jamais enregistrée) suffit.
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or secrets.token_urlsafe(50)
DEBUG = os.environ.get("DJANGO_DEBUG") == "1"
ALLOWED_HOSTS = ["djocho.vercel.app", ".vercel.app", "localhost", "127.0.0.1"]

INSTALLED_APPS = ["sorties"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "sorties.securite.EnTetesDeSecurite",
]
ROOT_URLCONF = "djocho_site.urls"
WSGI_APPLICATION = "djocho_site.wsgi.application"
TEMPLATES = []


def base_depuis_url(url):
    """Transforme postgres://utilisateur:motdepasse@hote/base?sslmode=require en réglage Django."""
    u = urlparse(url)
    options = dict(parse_qsl(u.query))
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote(u.path.lstrip("/")),
        "USER": unquote(u.username or ""),
        "PASSWORD": unquote(u.password or ""),
        "HOST": u.hostname or "",
        "PORT": str(u.port or ""),
        "OPTIONS": options,
        "CONN_MAX_AGE": 0,   # hébergement « serverless » : une connexion par requête
    }


DATABASES = {"default": base_depuis_url(os.environ.get("DATABASE_URL", "postgres://localhost/djocho"))}

USE_TZ = True
TIME_ZONE = "Europe/Paris"
LANGUAGE_CODE = "fr"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Photos envoyées en JSON (400 Ko max chacune) : 2,5 Mo par requête suffisent.
DATA_UPLOAD_MAX_MEMORY_SIZE = 2_621_440

# Sécurité HTTPS (Vercel passe la requête avec l'en-tête X-Forwarded-Proto).
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"

# Pages du site (index.html brouillé, logo, PWA) : servies par Django en local,
# et directement par l'hébergeur en ligne.
DOSSIER_PUBLIC = BASE_DIR / "public"

LOGGING = {
    "version": 1,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"django": {"handlers": ["console"], "level": "WARNING"}},
}
