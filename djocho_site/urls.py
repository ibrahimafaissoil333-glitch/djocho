"""Adresses du site."""
from django.urls import path, re_path

from sorties import rappels, vues_comptes, vues_liste, vues_pages, vues_sorties

urlpatterns = [
    # API (même contrat que l'ancienne version JavaScript)
    path("api/auth", vues_comptes.auth),
    path("api/events", vues_sorties.events),
    path("api/djocho", vues_liste.djocho),
    path("api/types", vues_sorties.types),
    path("api/push", rappels.push),
    path("api/rappels", rappels.rappels),
    # Pages (en local ; en ligne, l'hébergeur les sert lui-même)
    path("", vues_pages.accueil),
    re_path(r"^e/[A-Za-z0-9]{1,20}$", vues_pages.accueil),
    re_path(r"^(?P<nom>logo\.webp|manifest\.webmanifest|sw\.js|icones/[a-z0-9-]+\.png|i18n/[a-z]{2}\.js)$", vues_pages.fichier),
]
