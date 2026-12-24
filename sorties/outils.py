"""Outils communs : contrôle des données reçues, mots de passe, jetons, liens."""
import hashlib
import hmac
import json
import re
import secrets
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlsplit

TYPES_JSON = json.loads((Path(__file__).parent / "types.json").read_text(encoding="utf-8"))
TYPES = TYPES_JSON["types"]


class Refus(Exception):
    """Erreur montrée à l'utilisateur, avec son code HTTP."""
    def __init__(self, message, statut=400, besoin_code=False):
        super().__init__(message)
        self.statut = statut
        self.besoin_code = besoin_code


def texte(v, maxi, nom, obligatoire=False):
    s = v.strip() if isinstance(v, str) else ("" if v is None else _js_str(v).strip())
    if obligatoire and not s:
        raise Refus(f"{nom} manquant")
    if len(s) > maxi:
        raise Refus(f"{nom} trop long ({maxi} caractères max)")
    return s


def _js_str(v):
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)


def identifiant(v):
    if not isinstance(v, str) or not UUID_RE.match(v):
        raise Refus("identifiant invalide")
    return v


def lien_unique(v):
    if not isinstance(v, str) or not re.fullmatch(r"[A-Za-z0-9]{10}", v):
        raise Refus("lien invalide", 404)
    return v


IMG_RE = re.compile(r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$")


def image(v, maxi):
    if not isinstance(v, str) or not IMG_RE.match(v):
        raise Refus("image invalide")
    if len(v) > maxi:
        raise Refus("image trop lourde")
    return v


def date_sortie(v):
    d = texte(v, 40, "Date")
    if d:
        try:
            datetime.fromisoformat(d)
        except ValueError:
            raise Refus("date invalide")
    return d


# Lien unique d'une sortie : 10 caractères aléatoires (environ 59 bits).
ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"


def nouveau_lien():
    return "".join(secrets.choice(ALPHA) for _ in range(10))


def nouveau_code():
    return f"{secrets.randbelow(1_000_000):06d}"


# Mots de passe : jamais stockés en clair, seulement leur empreinte scrypt.
# Même format que l'ancienne version : les comptes existants continuent de marcher.
def _scrypt(mdp, sel, longueur):
    return hashlib.scrypt(mdp.encode("utf-8"), salt=sel, n=16384, r=8, p=1, dklen=longueur, maxmem=64 * 1024 * 1024)


def empreinte_mdp(mdp):
    import base64
    sel = secrets.token_bytes(16)
    return "scrypt$" + base64.b64encode(sel).decode() + "$" + base64.b64encode(_scrypt(mdp, sel, 64)).decode()


def verifier_mdp(mdp, stocke):
    import base64
    morceaux = str(stocke).split("$")
    if len(morceaux) != 3 or morceaux[0] != "scrypt" or not morceaux[1] or not morceaux[2]:
        return False
    try:
        voulu = base64.b64decode(morceaux[2])
        sel = base64.b64decode(morceaux[1])
    except ValueError:
        return False
    return hmac.compare_digest(voulu, _scrypt(mdp, sel, len(voulu)))


def sha256(t):
    return hashlib.sha256(str(t).encode("utf-8")).hexdigest()


def nouveau_jeton(octets=24):
    return secrets.token_urlsafe(octets)


def memes(a, b, vide_ok=False):
    """Comparaison en temps constant (codes, empreintes)."""
    x, y = str(a or "").encode(), str(b or "").encode()
    if not vide_ok and not x:
        return False
    return len(x) == len(y) and hmac.compare_digest(x, y)


def details_type(type_, v):
    src = v if isinstance(v, dict) else {}
    return {f["k"]: texte(src.get(f["k"]), 60, f["label"]) for f in TYPES[type_]["details"]}


def lien_https(v):
    """Lien (cotisation, billets, réservation) : https uniquement (jamais javascript:, data:…)."""
    s = texte(v, 300, "Lien")
    if not s:
        return ""
    erreur = Refus("lien invalide (il doit commencer par https://)")
    if any(c.isspace() for c in s) or any(ord(c) < 32 for c in s):
        raise erreur
    try:
        u = urlsplit(s)
    except ValueError:
        raise erreur
    hote = (u.hostname or "")
    if u.scheme.lower() != "https" or "." not in hote or u.username or u.password or "\\" in s:
        raise erreur
    # Forme propre du lien, comme le navigateur l'écrit (schéma et hôte en minuscules).
    try:
        hote_idna = hote.encode("idna").decode("ascii")
    except UnicodeError:
        raise erreur
    netloc = hote_idna + (f":{u.port}" if u.port else "")
    return "https://" + netloc + (u.path or "/") + (f"?{u.query}" if u.query else "") + (f"#{u.fragment}" if u.fragment else "")


def euros(v, nom):
    try:
        n = Decimal(str("" if v is None else v).replace(",", ".") or "0")
    except Exception:
        n = Decimal(0)
    if not n.is_finite():
        n = Decimal(0)
    n = n.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if not (0 <= n <= 100000):
        raise Refus(f"{nom} invalide")
    return n


def entier(v, mini, maxi):
    """Comme parseInt du JavaScript : « 3 », 3, « 3abc » donnent 3 ; le reste donne 0."""
    m = re.match(r"\s*([+-]?\d+)", _js_str(v)) if v is not None else None
    n = int(m.group(1)) if m else 0
    return max(mini, min(maxi, n))
