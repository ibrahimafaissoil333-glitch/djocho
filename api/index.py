"""Point d'entrée de Django sur Vercel : toutes les adresses /api/... arrivent ici."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "djocho_site.settings")

from djocho_site.wsgi import application  # noqa: E402

app = application
