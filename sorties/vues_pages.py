"""Pages du site quand Django tourne seul (en local, ou chez un hébergeur Python classique).
En ligne sur Vercel, ces fichiers sont servis directement, sans passer par Python."""
import mimetypes

from django.conf import settings
from django.http import FileResponse, Http404

TYPES_MIME = {".webmanifest": "application/manifest+json", ".js": "text/javascript; charset=utf-8",
              ".webp": "image/webp", ".png": "image/png"}


def accueil(request):
    page = settings.DOSSIER_PUBLIC / "index.html"
    if not page.is_file():
        raise Http404("lance d'abord : npm run build")
    r = FileResponse(open(page, "rb"), content_type="text/html; charset=utf-8")
    r["Cache-Control"] = "no-cache"
    return r


def fichier(request, nom):
    chemin = (settings.DOSSIER_PUBLIC / nom).resolve()
    if settings.DOSSIER_PUBLIC.resolve() not in chemin.parents or not chemin.is_file():
        raise Http404()
    ext = chemin.suffix
    r = FileResponse(open(chemin, "rb"), content_type=TYPES_MIME.get(ext) or mimetypes.guess_type(chemin.name)[0])
    if nom == "sw.js":
        r["Cache-Control"] = "no-cache"
    return r
