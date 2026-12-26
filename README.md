# DJOCHO — la liste partagée de vos sorties

**Site en ligne : [djocho.vercel.app](https://djocho.vercel.app)**

Djocho est un site pour organiser une sortie entre amis ou en famille : pique-nique, randonnée, cinéma,
plage, anniversaire, week-end… L'organisateur crée la sortie et partage le lien sur WhatsApp ;
chacun dit s'il vient et ce qu'il apporte, et la liste se met à jour sur tous les téléphones.

Le projet est né d'une vraie question entre amis : **qui apporte quoi ?**

## Fonctionnalités

- **16 types de sorties** (pique-nique, barbecue, randonnée, cinéma, restaurant, buffet, anniversaire,
  soirée, soirée pyjama, raclette, plage, sport, activité, concert, week-end, autre), chacun avec
  ses rubriques et une liste proposée à la création
- **Rendez-vous** : lieu, point de rencontre, heure, bouton d'itinéraire (Google Maps)
- **Réponses des invités** : « je viens », « je ne suis pas sûr », « je ne viens pas »
- **Lignes détaillées selon la rubrique** : quantité, détails, heure, adresse ou lien de position,
  type de transport, joueurs d'une équipe, photo, lien (billets, réservation, hôtel…)
- **Cotisation** : lien de paiement de l'organisateur, montant par personne, l'organisateur confirme
  qui a payé (le site ne touche jamais à l'argent)
- **Partage sur WhatsApp** du lien et, séparément, du code d'accès
- **Synchronisation** automatique toutes les 3 secondes entre les téléphones
- **Invités identifiés** (prénom et nom) : on voit qui a ajouté quoi, qui s'en occupe et qui a cotisé
- **Bilan PDF** de la sortie : texte et photos, texte seulement ou photos seulement
- **Application installable (PWA)** : Djocho s'ajoute à l'écran d'accueil du téléphone et s'ouvre en plein écran,
  même sans réseau

## Technologies

| Partie | Outil |
|---|---|
| Interface | HTML, CSS, JavaScript (sans framework), PWA (manifeste + service worker) |
| Serveur | **Python / Django** (`djocho_site/`, `sorties/`), hébergé sur Vercel |
| Base de données | PostgreSQL (Neon), modèles Django sur les tables existantes |

```
Navigateur ──fetch──> /api/auth    (comptes organisateurs)
                      /api/events  (mes sorties : créer, modifier, cotisation, code d'accès)
                      /api/djocho  (la liste d'une sortie, par son lien et son code)
                      /api/types   (les types de sorties et leurs rubriques)
                           └──Django (ORM + SQL paramétré)──> PostgreSQL
```

Organisation du code Django :

| Fichier | Rôle |
|---|---|
| `sorties/models.py` | les tables (comptes, sorties, lignes, participants, paiements) |
| `sorties/vues_comptes.py` | inscription, connexion, déconnexion |
| `sorties/vues_sorties.py` | les sorties de l'organisateur, cotisation, code d'accès |
| `sorties/vues_liste.py` | la liste d'une sortie (code d'accès, réponses, photos) |
| `sorties/securite.py` | en-têtes de sécurité, sessions, limites d'essais |
| `pwa/` | manifeste, service worker et icônes de l'application |

## Sécurité

- Chaque sortie a **un lien aléatoire et un code d'accès à 6 chiffres** : sans le code, la liste reste fermée.
  Trop d'essais ratés bloquent les tentatives pendant 15 minutes. Seul l'organisateur voit et change le code.
- Mots de passe stockés sous forme d'empreinte **scrypt**, jamais en clair ; connexion à temps de réponse constant.
- Session dans un cookie **HttpOnly, Secure, SameSite=Lax** ; la base ne garde que l'empreinte du jeton.
- Limites anti-abus : essais de connexion, créations de comptes, lignes, participants et photos par sortie.
- Requêtes SQL paramétrées, données validées côté serveur et contraintes dans la base (`schema.sql`),
  texte échappé à l'affichage, liens acceptés en `https://` uniquement.
- Écritures en JSON du même site seulement ; en-têtes de sécurité (CSP, HSTS, X-Frame-Options…) dans `vercel.json`.
- Aucun secret dans le code : l'adresse de la base est lue dans une variable d'environnement.

## Lancer le projet en local

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
npm install && npm run build          # prépare la page et les fichiers de l'appli dans public/
psql "$DATABASE_URL" -f schema.sql    # une seule fois, sur une base vide
export DATABASE_URL="postgres://utilisateur:motdepasse@hote/base"
python manage.py runserver
```

## Installer sa propre version

1. Créer une base PostgreSQL et y exécuter `schema.sql`.
2. Importer ce dépôt dans Vercel (Python est détecté grâce à `requirements.txt`).
3. Ajouter la variable d'environnement `DATABASE_URL` (l'adresse de connexion de la base).
4. Pour les rappels avant le rendez-vous : générer une paire de clés VAPID et ajouter `VAPID_PUBLIC` et `VAPID_PRIVATE`. Le fichier `.github/workflows/rappels.yml` appelle `/api/rappels` toutes les 10 minutes.
5. Pour « Mot de passe oublié » : ajouter `SMTP_USER` et `SMTP_PASSWORD` (par exemple une adresse Gmail et un mot de passe d'application). Sans eux, le lien reste caché.
6. Déployer.

## Auteur

Faissoil Ibrahima — étudiant en DWWM (Développeur Web et Web Mobile), en recherche d'alternance.
[Portfolio](https://portfolio-faissoil-ibrahima.netlify.app) · [GitHub](https://github.com/ibrahimafaissoil333-glitch)
