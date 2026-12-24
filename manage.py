#!/usr/bin/env python
"""Outil en ligne de commande de Django (lancer le serveur, vérifier le projet…)."""
import os
import sys

if __name__ == "__main__":
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "djocho_site.settings")
    from django.core.management import execute_from_command_line
    execute_from_command_line(sys.argv)
