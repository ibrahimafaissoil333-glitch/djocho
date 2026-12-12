# DJOCHO — la liste partagée du groupe

Application web pour organiser une sortie entre amis ou en famille (pique-nique, randonnée, barbecue…).
L'organisateur crée un compte et sa sortie, puis partage son lien unique sur WhatsApp.
Chacun ouvre le lien et indique ce qu'il apporte ; la liste se met à jour chez tout le monde.

## Fonctionnalités

- **Comptes organisateurs** : création de compte et connexion (email + mot de passe)
- **Plusieurs sorties par compte**, chacune avec **son lien unique** (`/e/XXXXXXXXXX`)
- **Partage en un clic** sur WhatsApp, ou copie du lien
- **Invités sans compte** : avec le lien, chacun ajoute ce qu'il apporte
- **Sorties cloisonnées** : on ne voit que la sortie dont on a le lien ; un autre organisateur ne voit jamais vos sorties
- **6 catégories** : viande et grillades, dessert, cotisation, accompagnement, boisson, matériel
- **Cocher** ce qui est réglé (avec le prénom), **cagnotte**, **photos**, **participants**
- **Jauge « prêt à X % »** et compte à rebours ; synchronisation automatique toutes les 3 secondes

## Technologies

| Partie | Outil |
|---|---|
| Interface | HTML, CSS, JavaScript (sans framework) |
| API | Fonctions serveur Vercel en Node.js (`api/`) |
| Base de données | PostgreSQL sur Neon (`@neondatabase/serverless`) |
| Hébergement | Vercel |

## Architecture

```
Navigateur ──fetch──> /api/auth    (comptes)
                      /api/events  (mes sorties : créer, modifier, supprimer)
                      /api/djocho  (la liste d'une sortie, par son lien)
                           └──SQL──> PostgreSQL (Neon)
```

## Sécurité

- Mots de passe stockés sous forme d'empreinte **scrypt** (jamais en clair).
- Session dans un cookie **HttpOnly, Secure, SameSite=Lax** ; la base ne garde que l'empreinte SHA-256 du jeton.
- Limite de **8 essais de connexion** par 15 minutes et par email.
- Toutes les requêtes sur une sortie sont filtrées par son identifiant ; un organisateur ne peut
  modifier ou supprimer que ses propres sorties.
- Liens de sortie aléatoires (10 caractères), requêtes SQL paramétrées, données validées côté
  serveur et contraintes dans la base (`schema.sql`), texte échappé à l'affichage.
- Les écritures n'acceptent que du JSON du même site (protection contre les requêtes d'autres sites).

## Installer sa propre version

1. Créer une base PostgreSQL (par exemple sur Neon) et y exécuter `schema.sql`.
2. Importer ce dépôt dans Vercel.
3. Ajouter la variable d'environnement `DATABASE_URL` (l'adresse de connexion de la base).
4. Déployer : Vercel publie la page et la fonction `/api/djocho`.

## Auteur

Faissoil Ibrahima — [portfolio](https://portfolio-faissoil-ibrahima.netlify.app) · [GitHub](https://github.com/ibrahimafaissoil333-glitch)
