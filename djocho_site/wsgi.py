"""Point d'entrée WSGI : c'est lui que l'hébergeur appelle."""
import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "djocho_site.settings")
application = get_wsgi_application()
