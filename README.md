# DJOCHO — la liste partagée du groupe

Application web pour organiser une sortie entre amis ou en famille (pique-nique, randonnée, barbecue…).
Chacun ouvre le même lien sur son téléphone et indique ce qu'il apporte. La liste se met à jour
chez tout le monde automatiquement.

## Fonctionnalités

- **6 catégories** : viande et grillades, dessert, cotisation, accompagnement, boisson, matériel
- **Ajouter, modifier, supprimer** un élément, avec une quantité et une photo
- **Cocher** ce qui est réglé : le prénom de la personne s'affiche
- **Cagnotte** : total prévu et total versé pour les cotisations
- **Participants** : « Je viens » avec le nombre de personnes en plus, et le total
- **Événement** : titre, date, lieu, message, logo, jauge « prêt à X % » et compte à rebours
- **Synchronisation automatique** toutes les 3 secondes, sans recharger la page
- Pas de compte à créer : le prénom est retenu sur le téléphone

## Technologies

| Partie | Outil |
|---|---|
| Interface | HTML, CSS, JavaScript (sans framework) |
| API | Fonction serveur Vercel en Node.js (`api/djocho.js`) |
| Base de données | PostgreSQL sur Neon (`@neondatabase/serverless`) |
| Hébergement | Vercel |

## Architecture

```
Navigateur ──fetch──> /api/djocho (Vercel, Node.js) ──SQL──> PostgreSQL (Neon)
```

- La page ne parle jamais directement à la base. L'adresse de la base (`DATABASE_URL`) reste
  secrète, dans les variables d'environnement de Vercel.
- Chaque écriture augmente un numéro de version (`djocho_rev`). Toutes les 3 secondes, la page
  envoie la version qu'elle connaît : si rien n'a changé, le serveur répond en quelques octets ;
  sinon il renvoie la liste à jour.
- Les photos sont chargées à part et gardées en cache, pour que la synchronisation reste légère.
- Le serveur vérifie chaque donnée (catégorie, longueurs, montants, format des images,
  identifiants) et la base a ses propres contraintes (`schema.sql`). Les requêtes SQL sont
  paramétrées, et tout texte est échappé à l'affichage.

## Installer sa propre version

1. Créer une base PostgreSQL (par exemple sur Neon) et y exécuter `schema.sql`.
2. Importer ce dépôt dans Vercel.
3. Ajouter la variable d'environnement `DATABASE_URL` (l'adresse de connexion de la base).
4. Déployer : Vercel publie la page et la fonction `/api/djocho`.

## Auteur

Faissoil Ibrahima — [portfolio](https://portfolio-faissoil-ibrahima.netlify.app) · [GitHub](https://github.com/ibrahimafaissoil333-glitch)
