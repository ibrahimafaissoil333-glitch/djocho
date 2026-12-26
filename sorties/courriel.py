"""Envoi des emails (mot de passe oublié) par SMTP.

Les réglages viennent seulement des variables d'environnement, jamais du code :
SMTP_USER, SMTP_PASSWORD (obligatoires), SMTP_HOST (smtp.gmail.com par défaut),
SMTP_PORT (587 par défaut), MAIL_FROM (facultatif).
"""
import logging
import os
from email.utils import formataddr

from django.core.mail import EmailMultiAlternatives, get_connection
from django.utils.html import escape

log = logging.getLogger("djocho")

# Le lien pointe toujours vers le vrai site : jamais vers l'adresse envoyée par le navigateur
# (sinon un pirate pourrait faire envoyer un lien vers son propre site).
SITE = os.environ.get("SITE_URL", "https://djocho.vercel.app").rstrip("/")

TEXTES = {
    "fr": ("Ton nouveau mot de passe DJOCHO",
           "Bonjour {nom},",
           "Tu as demandé à changer ton mot de passe DJOCHO. Clique sur le bouton pour en choisir un nouveau. Le lien marche pendant 30 minutes, une seule fois.",
           "Choisir un nouveau mot de passe",
           "Si ce n'est pas toi, ignore cet email : ton mot de passe ne change pas."),
    "en": ("Your new DJOCHO password",
           "Hello {nom},",
           "You asked to change your DJOCHO password. Click the button to choose a new one. The link works for 30 minutes, only once.",
           "Choose a new password",
           "If this wasn't you, ignore this email: your password stays the same."),
    "ar": ("كلمة مرور DJOCHO الجديدة",
           "مرحبًا {nom}،",
           "طلبت تغيير كلمة مرور DJOCHO. اضغط على الزر لاختيار كلمة جديدة. يعمل الرابط لمدة 30 دقيقة ومرة واحدة فقط.",
           "اختيار كلمة مرور جديدة",
           "إن لم تكن أنت، تجاهل هذه الرسالة: كلمة مرورك لن تتغير."),
    "zh": ("你的 DJOCHO 新密码",
           "{nom}，你好：",
           "你申请了修改 DJOCHO 密码。点击按钮设置新密码。链接 30 分钟内有效，只能使用一次。",
           "设置新密码",
           "如果不是你本人操作，请忽略这封邮件：你的密码不会改变。"),
}


def envoi_possible():
    return bool(os.environ.get("SMTP_USER") and os.environ.get("SMTP_PASSWORD"))


def envoyer_lien_oubli(email, nom, jeton, lang):
    t = TEXTES.get(lang if lang in TEXTES else "fr")
    lien = f"{SITE}/?reset={jeton}"
    sujet, bonjour, corps, bouton, fin = t
    bonjour = bonjour.format(nom=nom)
    sens = ' dir="rtl"' if lang == "ar" else ""
    texte = f"{bonjour}\n\n{corps}\n\n{lien}\n\n{fin}\n\nDJOCHO"
    html = f"""<div{sens} style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0b2b2e">
<p style="font-size:20px;font-weight:bold;color:#0a7075">DJOCHO</p>
<p>{escape(bonjour)}</p><p>{escape(corps)}</p>
<p style="margin:28px 0"><a href="{escape(lien)}" style="background:#0e8a91;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold">{escape(bouton)}</a></p>
<p style="color:#5b7472;font-size:13px">{escape(fin)}</p></div>"""
    user = os.environ["SMTP_USER"]
    expediteur = os.environ.get("MAIL_FROM") or formataddr(("DJOCHO", user))
    try:
        port = int(os.environ.get("SMTP_PORT", "587"))
        cx = get_connection("django.core.mail.backends.smtp.EmailBackend",
                            host=os.environ.get("SMTP_HOST", "smtp.gmail.com"), port=port,
                            username=user, password=os.environ["SMTP_PASSWORD"],
                            use_ssl=(port == 465), use_tls=(port != 465), timeout=8)
        m = EmailMultiAlternatives(sujet, texte, expediteur, [email], connection=cx)
        m.attach_alternative(html, "text/html")
        m.send()
    except Exception as e:  # on ne dit rien au navigateur : la réponse reste la même
        log.warning("email non envoyé (%s)", type(e).__name__)
