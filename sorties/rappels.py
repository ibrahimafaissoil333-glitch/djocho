"""Rappels avant le rendez-vous (notifications « push »).

- Chaque téléphone ou ordinateur qui accepte les notifications s'abonne (/api/push).
- L'organisateur connecté reçoit les rappels de toutes ses sorties ; un invité, ceux des
  sorties qu'il a ouvertes avec le bon code d'accès.
- /api/rappels envoie les rappels dus (par défaut 4 h avant). Il est appelé toutes les
  10 minutes par une tâche planifiée ; l'appeler plus souvent ne fait rien de plus
  (chaque rappel n'est envoyé qu'une fois par date de rendez-vous).
"""
import json
import logging
import os
import re
from datetime import datetime, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from django.http import JsonResponse

from .outils import Refus, entier, texte
from .securite import api, compte_connecte, corps_json, essais_compte, ip_client, noter_essai_compte, sql
from .vues_liste import trouver_sortie, verifier_acces

log = logging.getLogger("django")
PARIS = ZoneInfo("Europe/Paris")
DELAIS = (60, 240, 1440)   # 1 h, 4 h, 1 jour

# Seuls les vrais services de notification des navigateurs sont acceptés
# (sinon notre serveur pourrait être poussé à envoyer des requêtes n'importe où).
HOTES_PUSH = re.compile(r"^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|"
                        r"[a-z0-9.-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|"
                        r"[a-z0-9.-]+\.notify\.windows\.com)$")

TEXTES = {
    "fr": ("Rappel : {t}", "Rendez-vous dans {d}{l}", {60: "1 h", 240: "4 h", 1440: "1 jour"}, " · "),
    "en": ("Reminder: {t}", "Meet-up in {d}{l}", {60: "1 hour", 240: "4 hours", 1440: "1 day"}, " · "),
    "ar": ("تذكير: {t}", "الموعد بعد {d}{l}", {60: "ساعة", 240: "4 ساعات", 1440: "يوم"}, " · "),
    "zh": ("提醒：{t}", "{d}后集合{l}", {60: "1 小时", 240: "4 小时", 1440: "1 天"}, " · "),
}


def cle_publique():
    return os.environ.get("VAPID_PUBLIC", "")


def abonnement(b):
    s = b.get("sub")
    if not isinstance(s, dict) or not isinstance(s.get("keys"), dict):
        raise Refus("abonnement invalide")
    endpoint = s.get("endpoint")
    if not isinstance(endpoint, str) or len(endpoint) > 1000 or not endpoint.startswith("https://"):
        raise Refus("abonnement invalide")
    if not HOTES_PUSH.match((urlsplit(endpoint).hostname or "").lower()):
        raise Refus("service de notification non reconnu")
    p256dh, auth = s["keys"].get("p256dh"), s["keys"].get("auth")
    if not all(isinstance(x, str) and re.fullmatch(r"[A-Za-z0-9_=-]{8,200}", x) for x in (p256dh, auth)):
        raise Refus("abonnement invalide")
    return endpoint, p256dh, auth


def reglages(b):
    d = entier(b.get("delai_min"), 15, 2880) if b.get("delai_min") is not None else 240
    if d not in DELAIS:
        d = 240
    lang = b.get("lang") if b.get("lang") in TEXTES else "fr"
    return d, b.get("actif") is not False, lang


@api("GET", "POST")
def push(request):
    if request.method == "GET":
        return JsonResponse({"cle": cle_publique()})
    b = corps_json(request)
    action = b.get("action")
    endpoint, p256dh, auth = abonnement(b)

    if action == "subscribe":
        ip = ip_client(request)
        if essais_compte("push:" + ip, 60) >= 30:
            raise Refus("trop d'abonnements, réessaie plus tard", 429)
        noter_essai_compte("push:" + ip)
        compte = compte_connecte(request)
        delai, actif, lang = reglages(b)
        sql("""insert into push_subs (endpoint, p256dh, auth, user_id, delai_min, actif, lang)
               values (%s, %s, %s, %s, %s, %s, %s)
               on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth,
                 user_id = coalesce(excluded.user_id, push_subs.user_id),
                 delai_min = excluded.delai_min, actif = excluded.actif, lang = excluded.lang""",
            [endpoint, p256dh, auth, compte.id if compte else None, delai, actif, lang])
        return JsonResponse({"ok": True})

    lignes = sql("select id from push_subs where endpoint = %s and p256dh = %s and auth = %s", [endpoint, p256dh, auth])
    if not lignes:
        raise Refus("abonnement inconnu", 404)
    sub_id = lignes[0][0]

    if action == "follow":
        # Suivre une sortie : seulement avec le bon code d'accès (ou en étant son organisateur).
        sortie = trouver_sortie(b.get("e"))
        verifier_acces(request, sortie)
        sql("""insert into push_suivi (sub_id, event_id, suivi) values (%s, %s, true)
               on conflict (sub_id, event_id) do update set suivi = true""", [sub_id, sortie.id])
        return JsonResponse({"ok": True})

    if action == "settings":
        delai, actif, lang = reglages(b)
        sql("update push_subs set delai_min = %s, actif = %s, lang = %s where id = %s", [delai, actif, lang, sub_id])
        return JsonResponse({"ok": True})

    if action == "unsubscribe":
        sql("delete from push_subs where id = %s", [sub_id])
        return JsonResponse({"ok": True})

    raise Refus("action inconnue")


def heure_rdv(texte_date):
    """« 2026-12-14T14:00 » (heure de Paris) -> date avec fuseau, ou None."""
    try:
        d = datetime.fromisoformat(texte_date)
    except (TypeError, ValueError):
        return None
    if len(texte_date) <= 10:          # date sans heure : rappel calculé depuis 9 h
        d = d.replace(hour=9)
    return d if d.tzinfo else d.replace(tzinfo=PARIS)


def envoyer(sub, donnees):
    """Envoie une notification. Renvoie False si l'abonnement n'existe plus chez le service."""
    from pywebpush import WebPushException, webpush
    try:
        webpush(subscription_info={"endpoint": sub["endpoint"], "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]}},
                data=json.dumps(donnees, ensure_ascii=False), vapid_private_key=os.environ.get("VAPID_PRIVATE", ""),
                vapid_claims={"sub": "https://djocho.vercel.app"}, ttl=3600, timeout=8)
        return True
    except WebPushException as e:
        code = getattr(getattr(e, "response", None), "status_code", None)
        if code in (404, 410):
            return False
        log.warning("rappel non envoyé (%s)", code)
        return True


@api("GET", "POST")
def rappels(request):
    # Pas plus d'un passage par minute, même si on l'appelle très souvent.
    ok = sql("""insert into push_passage (id, at) values (1, now())
                on conflict (id) do update set at = now() where push_passage.at < now() - interval '50 seconds'
                returning id""")
    if not ok:
        return JsonResponse({"ok": True, "envoyes": 0, "passage": "trop tôt"})
    if not os.environ.get("VAPID_PRIVATE"):
        return JsonResponse({"ok": False, "erreur": "clés de notification absentes"}, status=503)

    maintenant = datetime.now(PARIS)
    candidats = sql("""
        select s.id, s.endpoint, s.p256dh, s.auth, s.delai_min, s.lang, e.id, e.slug, e.titre, e.lieu, e.date_event,
               coalesce(f.envoye_pour, '')
          from push_subs s
          join events e on (e.owner_id = s.user_id
                            or exists (select 1 from push_suivi x where x.sub_id = s.id and x.event_id = e.id and x.suivi))
          left join push_suivi f on f.sub_id = s.id and f.event_id = e.id
         where s.actif and e.date_event <> '' and coalesce(f.envoye_pour, '') <> e.date_event
           and e.date_event >= %s and e.date_event <= %s""",
        [(maintenant - timedelta(days=1)).strftime("%Y-%m-%d"), (maintenant + timedelta(days=2)).strftime("%Y-%m-%dT%H:%M")])
    envoyes, partis = 0, set()
    for (sid, endpoint, p256dh, auth, delai, lang, eid, slug, titre, lieu, date_ev, deja) in candidats:
        rdv = heure_rdv(date_ev)
        if not rdv or not (rdv - timedelta(minutes=delai) <= maintenant < rdv):
            continue
        if sid in partis:
            continue
        t_titre, t_corps, durees, sep = TEXTES.get(lang, TEXTES["fr"])
        reste = rdv - maintenant
        proche = min(durees, key=lambda m: abs(m - reste.total_seconds() / 60))
        donnees = {"title": t_titre.format(t=titre), "body": t_corps.format(d=durees[proche], l=(sep + lieu) if lieu else ""),
                   "url": f"/e/{slug}", "tag": f"rdv-{slug}"}
        if envoyer({"endpoint": endpoint, "p256dh": p256dh, "auth": auth}, donnees):
            sql("""insert into push_suivi (sub_id, event_id, suivi, envoye_pour) values (%s, %s, false, %s)
                   on conflict (sub_id, event_id) do update set envoye_pour = excluded.envoye_pour""", [sid, eid, date_ev])
            envoyes += 1
        else:
            sql("delete from push_subs where id = %s", [sid])   # appareil désabonné : on l'oublie
            partis.add(sid)
    return JsonResponse({"ok": True, "envoyes": envoyes})
