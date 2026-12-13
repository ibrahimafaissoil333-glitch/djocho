// Les types de sortie : ce qu'on demande pour le rendez-vous, les rubriques de la liste
// et la liste proposée à la création. Une seule source, lue par le serveur et envoyée au site.
// Chaque suggestion : [rubrique, nom, quantité].

export const TYPES = {
  piquenique: {
    ic: "basket",
    label: "Pique-nique",
    lieu: "Où ? (parc, jardin, bord de l'eau…)", lieuPh: "ex : Parc de la Villette, prairie du Triangle",
    rdvPh: "ex : entrée principale, côté métro",
    details: [],
    cats: ["BOISSONS", "SALÉ", "DESSERTS", "FRUITS", "MATÉRIEL"],
    suggest: [
      ["BOISSONS", "Eau", "3 packs"], ["BOISSONS", "Jus de fruits", ""], ["BOISSONS", "Sodas", ""],
      ["SALÉ", "Sandwichs", "1 par personne"], ["SALÉ", "Chips", ""], ["SALÉ", "Quiche ou tarte salée", ""],
      ["DESSERTS", "Gâteau", ""], ["DESSERTS", "Cookies ou biscuits", ""],
      ["FRUITS", "Pastèque", ""], ["FRUITS", "Raisin", ""],
      ["MATÉRIEL", "Panier", ""], ["MATÉRIEL", "Nappe ou plaid", ""], ["MATÉRIEL", "Glacière", ""],
      ["MATÉRIEL", "Gobelets, assiettes, couverts", ""], ["MATÉRIEL", "Sacs poubelle", ""],
    ],
  },
  barbecue: {
    ic: "flame",
    label: "Barbecue",
    lieu: "Où ?", lieuPh: "ex : Parc de la Villette, aire de barbecue",
    rdvPh: "ex : devant l'entrée du parc",
    details: [],
    cats: ["VIANDE ET GRILLADES", "ACCOMPAGNEMENT", "BOISSON", "DESSERT", "MATÉRIEL"],
    suggest: [
      ["VIANDE ET GRILLADES", "Merguez", ""], ["VIANDE ET GRILLADES", "Brochettes", ""], ["VIANDE ET GRILLADES", "Poulet", ""],
      ["ACCOMPAGNEMENT", "Pain", ""], ["ACCOMPAGNEMENT", "Salade", ""], ["ACCOMPAGNEMENT", "Chips", ""],
      ["BOISSON", "Eau", ""], ["BOISSON", "Jus et sodas", ""],
      ["DESSERT", "Fruits", ""], ["DESSERT", "Gâteau", ""],
      ["MATÉRIEL", "Barbecue", ""], ["MATÉRIEL", "Charbon et allume-feu", ""],
      ["MATÉRIEL", "Gobelets, assiettes, couverts", ""], ["MATÉRIEL", "Sacs poubelle", ""],
    ],
  },
  randonnee: {
    ic: "mountain",
    label: "Randonnée",
    lieu: "Départ du parcours", lieuPh: "ex : Forêt de Fontainebleau, parking du Bas-Bréau",
    rdvPh: "ex : Gare de Lyon, sous l'horloge",
    details: [
      { k: "distance", label: "Distance", ph: "ex : 12 km" },
      { k: "niveau", label: "Niveau", ph: "ex : facile, moyen, sportif" },
      { k: "duree", label: "Durée", ph: "ex : 4 h" },
    ],
    cats: ["EAU", "EN-CAS", "ÉQUIPEMENT", "SÉCURITÉ", "TRANSPORT"],
    suggest: [
      ["EAU", "Gourde pleine", "1,5 L chacun"], ["EAU", "Eau en plus", "1 pack"],
      ["EN-CAS", "Fruits secs", ""], ["EN-CAS", "Barres de céréales", ""], ["EN-CAS", "Pique-nique du midi", "chacun le sien"],
      ["ÉQUIPEMENT", "Bonnes chaussures", "chacun"], ["ÉQUIPEMENT", "Coupe-vent", "chacun"], ["ÉQUIPEMENT", "Bâtons de marche", ""],
      ["SÉCURITÉ", "Trousse de secours", ""], ["SÉCURITÉ", "Lampe frontale", ""], ["SÉCURITÉ", "Batterie de téléphone", ""],
      ["TRANSPORT", "Voiture (places libres)", ""],
    ],
  },
  cinema: {
    ic: "film",
    label: "Cinéma",
    lieu: "Quel cinéma ?", lieuPh: "ex : nom et adresse du cinéma",
    rdvPh: "ex : devant l'entrée, côté caisses",
    details: [
      { k: "film", label: "Film", ph: "ex : titre du film" },
      { k: "seance", label: "Séance", ph: "ex : 20h45, VF" },
    ],
    cats: ["BILLETS", "TRANSPORT", "GRIGNOTAGE", "APRÈS LA SÉANCE"],
    suggest: [
      ["BILLETS", "Réserver les places en ligne", ""],
      ["TRANSPORT", "Voiture (places libres)", ""],
      ["GRIGNOTAGE", "Pop-corn à partager", ""], ["GRIGNOTAGE", "Boissons", ""],
      ["APRÈS LA SÉANCE", "Choisir un resto", ""], ["APRÈS LA SÉANCE", "Réserver la table", ""],
    ],
  },
  restaurant: {
    ic: "utensils-crossed",
    label: "Restaurant",
    lieu: "Quel restaurant ?", lieuPh: "ex : nom et adresse du restaurant",
    rdvPh: "ex : devant le restaurant",
    details: [
      { k: "cuisine", label: "Type de cuisine", ph: "ex : comorienne, italienne, grillades" },
      { k: "reservation", label: "Réservé au nom de", ph: "ex : Awa" },
    ],
    cats: ["RÉSERVATION", "TRANSPORT", "À PRÉVOIR"],
    suggest: [
      ["RÉSERVATION", "Appeler pour réserver", ""], ["RÉSERVATION", "Vérifier les prix du menu", ""],
      ["TRANSPORT", "Voiture (places libres)", ""], ["À PRÉVOIR", "Liquide ou carte pour payer", "chacun"],
    ],
  },
  buffet: {
    ic: "plate",
    label: "Buffet à volonté",
    lieu: "Quel buffet ?", lieuPh: "ex : nom et adresse du buffet",
    rdvPh: "ex : devant l'entrée du buffet",
    details: [
      { k: "formule", label: "Formule et prix", ph: "ex : midi 15 €, soir 22 €" },
      { k: "reservation", label: "Réservé au nom de", ph: "ex : Awa" },
    ],
    cats: ["RÉSERVATION", "TRANSPORT", "À PRÉVOIR"],
    suggest: [
      ["RÉSERVATION", "Réserver une table pour le groupe", ""], ["RÉSERVATION", "Vérifier les prix midi / soir et enfants", ""],
      ["TRANSPORT", "Voiture (places libres)", ""],
      ["À PRÉVOIR", "Liquide ou carte pour payer", "chacun"], ["À PRÉVOIR", "Arriver le ventre vide", "chacun"],
    ],
  },
  anniversaire: {
    ic: "cake-slice",
    label: "Anniversaire",
    lieu: "Où ?", lieuPh: "ex : chez Amina, adresse",
    rdvPh: "ex : en bas de l'immeuble",
    details: [{ k: "pour", label: "L'anniversaire de", ph: "ex : Amina" }],
    cats: ["GÂTEAU", "BOISSONS", "À MANGER", "DÉCO", "CADEAU", "MUSIQUE"],
    suggest: [
      ["GÂTEAU", "Gâteau d'anniversaire", ""], ["GÂTEAU", "Bougies", ""],
      ["BOISSONS", "Jus et sodas", ""], ["À MANGER", "Amuse-bouches", ""],
      ["DÉCO", "Ballons", ""], ["DÉCO", "Guirlande", ""],
      ["CADEAU", "Cadeau commun", ""], ["MUSIQUE", "Enceinte", ""], ["MUSIQUE", "Playlist", ""],
    ],
  },
  soiree: {
    ic: "party",
    label: "Soirée / fête",
    lieu: "Où ?", lieuPh: "ex : chez Karim, adresse",
    rdvPh: "ex : code de la porte, étage",
    details: [{ k: "theme", label: "Thème ou tenue", ph: "ex : tout en blanc" }],
    cats: ["BOISSONS", "À MANGER", "MUSIQUE", "DÉCO", "MATÉRIEL"],
    suggest: [
      ["BOISSONS", "Jus et sodas", ""], ["BOISSONS", "Eau", ""], ["BOISSONS", "Glaçons", ""],
      ["À MANGER", "Pizzas ou plats", ""], ["À MANGER", "Chips et gâteaux apéro", ""], ["À MANGER", "Dessert", ""],
      ["MUSIQUE", "Enceinte", ""], ["MUSIQUE", "Playlist", ""],
      ["DÉCO", "Guirlandes lumineuses", ""],
      ["MATÉRIEL", "Gobelets, assiettes, serviettes", ""], ["MATÉRIEL", "Sacs poubelle", ""],
    ],
  },
  pyjama: {
    ic: "moon",
    label: "Soirée pyjama",
    lieu: "Chez qui ?", lieuPh: "ex : chez Amina, adresse",
    rdvPh: "ex : arrivée vers 18h, code de la porte",
    details: [{ k: "fin", label: "Jusqu'à quand", ph: "ex : on dort sur place, départ dimanche 11h" }],
    cats: ["JEUX", "GOÛTER", "BOISSONS", "FILMS", "DODO"],
    suggest: [
      ["JEUX", "Jeu de cartes (UNO…)", ""], ["JEUX", "Jeux de société", ""], ["JEUX", "Console et manettes", ""],
      ["GOÛTER", "Gâteaux et biscuits", ""], ["GOÛTER", "Bonbons", ""], ["GOÛTER", "Pop-corn", ""], ["GOÛTER", "Petit-déjeuner du lendemain", ""],
      ["BOISSONS", "Jus de fruits", ""], ["BOISSONS", "Chocolat chaud", ""],
      ["FILMS", "Choisir les films", ""],
      ["DODO", "Pyjama", "chacun"], ["DODO", "Sac de couchage ou matelas", "chacun"], ["DODO", "Oreiller", "chacun"], ["DODO", "Brosse à dents", "chacun"],
    ],
  },
  raclette: {
    ic: "cheese",
    label: "Raclette",
    lieu: "Chez qui ?", lieuPh: "ex : chez Karim, adresse",
    rdvPh: "ex : code de la porte, étage",
    details: [],
    cats: ["FROMAGE", "CHARCUTERIE ET VIANDE", "ACCOMPAGNEMENT", "BOISSONS", "DESSERT", "MATÉRIEL"],
    suggest: [
      ["FROMAGE", "Fromage à raclette", "environ 200 g par personne"],
      ["CHARCUTERIE ET VIANDE", "Charcuterie ou viande froide", "environ 150 g par personne"],
      ["ACCOMPAGNEMENT", "Pommes de terre", "environ 250 g par personne"], ["ACCOMPAGNEMENT", "Cornichons", ""],
      ["ACCOMPAGNEMENT", "Oignons blancs", ""], ["ACCOMPAGNEMENT", "Salade verte", ""], ["ACCOMPAGNEMENT", "Pain", ""],
      ["BOISSONS", "Jus et sodas", ""], ["BOISSONS", "Eau", ""],
      ["DESSERT", "Fruits ou sorbet", ""],
      ["MATÉRIEL", "Appareil à raclette", ""], ["MATÉRIEL", "Rallonge électrique", ""], ["MATÉRIEL", "Grande casserole pour les pommes de terre", ""],
    ],
  },
  plage: {
    ic: "sun",
    label: "Plage",
    lieu: "Quelle plage ?", lieuPh: "ex : nom de la plage",
    rdvPh: "ex : parking de la plage",
    details: [],
    cats: ["BOISSONS", "À MANGER", "DESSERT", "MATÉRIEL", "JEUX"],
    suggest: [
      ["BOISSONS", "Eau", ""], ["BOISSONS", "Jus et sodas", ""],
      ["À MANGER", "Sandwichs", ""], ["À MANGER", "Salade composée", ""],
      ["DESSERT", "Fruits frais", ""], ["DESSERT", "Gâteau ou biscuits", ""],
      ["MATÉRIEL", "Parasol", ""], ["MATÉRIEL", "Serviettes", "chacun"], ["MATÉRIEL", "Crème solaire", ""],
      ["MATÉRIEL", "Glacière", ""], ["MATÉRIEL", "Natte ou moquette", ""], ["MATÉRIEL", "Enceinte", ""],
      ["MATÉRIEL", "Barbecue portable", ""], ["MATÉRIEL", "Marmite", ""], ["MATÉRIEL", "Couteau et planche", ""], ["MATÉRIEL", "Panier", ""],
      ["JEUX", "Ballon", ""], ["JEUX", "Raquettes", ""], ["JEUX", "Jeu de cartes", ""],
    ],
  },
  sport: {
    ic: "ball",
    label: "Sport / match",
    lieu: "Quel terrain ?", lieuPh: "ex : city-stade ou salle, adresse",
    rdvPh: "ex : devant le terrain",
    details: [{ k: "sport", label: "Sport", ph: "ex : foot, basket" }],
    cats: ["ÉQUIPES", "SÉANCES", "MATÉRIEL", "EAU"],
    suggest: [
      ["ÉQUIPES", "Équipe 1", ""], ["ÉQUIPES", "Équipe 2", ""],
      ["SÉANCES", "Échauffement", ""], ["SÉANCES", "Match", ""],
      ["MATÉRIEL", "Ballon", ""], ["MATÉRIEL", "Chasubles", "1 par joueur"], ["MATÉRIEL", "Plots", ""],
      ["EAU", "Bouteilles d'eau", "1 par joueur"], ["EAU", "Gourdes", ""],
    ],
  },
  activite: {
    ic: "target",
    label: "Activité / loisirs",
    lieu: "Où ?", lieuPh: "ex : bowling, karting, laser game, escape game…",
    rdvPh: "ex : à l'accueil",
    details: [
      { k: "activite", label: "Activité", ph: "ex : bowling" },
      { k: "creneau", label: "Créneau réservé", ph: "ex : 15h - 17h" },
    ],
    cats: ["RÉSERVATION", "TRANSPORT", "À PRÉVOIR"],
    suggest: [
      ["RÉSERVATION", "Réserver le créneau", ""], ["RÉSERVATION", "Vérifier le prix par personne", ""],
      ["TRANSPORT", "Voiture (places libres)", ""],
      ["À PRÉVOIR", "Tenue confortable", "chacun"], ["À PRÉVOIR", "Chaussettes (bowling, trampoline)", "chacun"],
    ],
  },
  concert: {
    ic: "mic",
    label: "Concert / spectacle",
    lieu: "Quelle salle ?", lieuPh: "ex : nom et adresse de la salle",
    rdvPh: "ex : devant l'entrée principale",
    details: [
      { k: "artiste", label: "Artiste ou spectacle", ph: "ex : nom de l'artiste" },
      { k: "portes", label: "Ouverture des portes", ph: "ex : 19h" },
    ],
    cats: ["BILLETS", "TRANSPORT", "À PRÉVOIR"],
    suggest: [
      ["BILLETS", "Acheter les billets", ""], ["BILLETS", "Envoyer les billets à chacun", ""],
      ["TRANSPORT", "Trajet aller", ""], ["TRANSPORT", "Trajet retour (dernier métro ?)", ""],
      ["À PRÉVOIR", "Pièce d'identité", "chacun"], ["À PRÉVOIR", "Batterie de téléphone", ""],
    ],
  },
  weekend: {
    ic: "car",
    label: "Week-end / voyage",
    lieu: "Destination", lieuPh: "ex : Deauville",
    rdvPh: "ex : gare Saint-Lazare, quai",
    details: [
      { k: "logement", label: "Logement", ph: "ex : gîte, hôtel, Airbnb" },
      { k: "retour", label: "Retour", ph: "ex : dimanche 18h" },
    ],
    cats: ["TRANSPORT", "HÉBERGEMENT", "À MANGER", "PROGRAMME", "AFFAIRES"],
    // Au week-end, « À MANGER » parle d'un repas (où, quand, qui paie), pas d'un plat à apporter.
    catmeta: {
      "À MANGER": { fields: ["heure", "adresse"], note: "ex : resto de l'hôtel, qui paie…", qty: "ex : pour 6", link: "Lien du restaurant (optionnel)", adresse: "Où on mange" },
    },
    suggest: [
      ["TRANSPORT", "Billets de train ou covoiturage", ""],
      ["HÉBERGEMENT", "Réserver le logement", ""], ["HÉBERGEMENT", "Draps et serviettes ?", ""],
      ["À MANGER", "Courses du premier soir", ""], ["À MANGER", "Petit-déjeuner", ""],
      ["PROGRAMME", "Activité du samedi", ""], ["PROGRAMME", "Visite du dimanche", ""],
      ["AFFAIRES", "Pièce d'identité", "chacun"], ["AFFAIRES", "Chargeurs", "chacun"], ["AFFAIRES", "Trousse de toilette", "chacun"],
    ],
  },
  autre: {
    ic: "sparkles",
    label: "Autre sortie",
    lieu: "Où ?", lieuPh: "ex : lieu de la sortie",
    rdvPh: "ex : point de rencontre",
    details: [],
    cats: ["À APPORTER", "À FAIRE"],
    suggest: [],
  },
};

// Réglages de chaque rubrique : les champs en plus (heure, adresse, transport, joueurs),
// les exemples affichés et le nom du lien. Un type peut les remplacer avec « catmeta ».
// Toutes les lignes ont en plus : nom, quantité, détails, photo et lien.
const MANGER = { note: "ex : fait maison, halal, sans porc, végétarien…", qty: "ex : 2 paquets" };
const PLANNING = { fields: ["heure", "adresse"], note: "ex : on se retrouve devant l'entrée", qty: "", adresse: "Lieu (adresse ou position)", heureLabel: "Heure", link: "Lien (optionnel)" };
export const CAT_META = {
  "BOISSONS": { note: "ex : gazeuse, plate, sans sucre, marque…", qty: "ex : 6 bouteilles" },
  "BOISSON": { note: "ex : gazeuse, plate, sans sucre, marque…", qty: "ex : 6 bouteilles" },
  "EAU": { note: "ex : bouteilles ou gourdes", qty: "ex : 6 bouteilles, 3 gourdes" },
  "SALÉ": MANGER, "À MANGER": MANGER, "EN-CAS": MANGER, "GRIGNOTAGE": MANGER, "GOÛTER": MANGER,
  "DESSERT": { note: "ex : tarte aux pommes, gâteau au chocolat, glace…", qty: "ex : 1 grand" },
  "DESSERTS": { note: "ex : tarte aux pommes, gâteau au chocolat, glace…", qty: "ex : 1 grand" },
  "GÂTEAU": { note: "ex : chocolat, fraisier, nombre de parts…", qty: "ex : 1" },
  "FRUITS": { note: "ex : pastèque, mangue, raisin…", qty: "ex : 1 kg" },
  "VIANDE ET GRILLADES": { note: "ex : poulet, merguez, saucisses, bœuf, brochettes…", qty: "ex : 2 kg" },
  "CHARCUTERIE ET VIANDE": { note: "ex : jambon, viande séchée, poulet fumé…", qty: "ex : 1 kg" },
  "ACCOMPAGNEMENT": { note: "ex : riz, salade, frites, pain…", qty: "ex : 1 saladier" },
  "FROMAGE": { note: "ex : nature, fumé, au poivre…", qty: "ex : 1 kg" },
  "MATÉRIEL": { note: "ex : barbecue, marmite, couteau, enceinte, natte, panier, ballon…", qty: "ex : 2" },
  "ÉQUIPEMENT": { note: "ex : taille, marque…", qty: "ex : 1 par personne" },
  "JEUX": { note: "ex : UNO, Monopoly, ballon, raquettes…", qty: "ex : 1" },
  "FILMS": { note: "ex : titre du film", qty: "", link: "Lien du film (Netflix, YouTube…)" },
  "DODO": { fields: ["heure", "adresse"], note: "ex : nom de l'hôtel, qui dort où…", qty: "", heureLabel: "Heure du coucher ou d'arrivée", adresse: "Adresse et ville (si hôtel)", link: "Lien de l'hôtel (optionnel)" },
  "HÉBERGEMENT": { fields: ["heure", "adresse"], note: "ex : nom de l'hébergeur, nombre de chambres…", qty: "", heureLabel: "Heure d'arrivée", adresse: "Adresse et ville", link: "Lien de l'hôtel ou du logement" },
  "TRANSPORT": { fields: ["mode", "heure", "adresse"], note: "ex : RER B direction Massy, 3 places libres…", qty: "", heureLabel: "Heure de départ", adresse: "Point de départ", link: "Lien : itinéraire, billet, taxi / VTC…" },
  "BILLETS": { note: "ex : qui achète, pour combien de personnes", qty: "ex : 7 places", link: "Lien des billets achetés" },
  "RÉSERVATION": { fields: ["heure"], note: "ex : au nom de qui, pour combien", qty: "ex : 8 personnes", heureLabel: "Heure de la réservation", link: "Lien de la réservation" },
  "ÉQUIPES": { fields: ["membres"], note: "ex : couleur du maillot", qty: "", link: "Lien (optionnel)", photo: "Logo ou photo de l'équipe" },
  "SÉANCES": PLANNING, "PROGRAMME": PLANNING, "À PRÉVOIR": PLANNING, "À FAIRE": PLANNING, "APRÈS LA SÉANCE": PLANNING,
};
export const DEFAULT_META = { note: "ex : marque, taille, précisions…", qty: "ex : 2", link: "Lien (optionnel)" };
export const metaOf = (type, cat) => ((TYPES[type] && TYPES[type].catmeta && TYPES[type].catmeta[cat]) || CAT_META[cat] || DEFAULT_META);

// Ce qu'on envoie au site (sans les suggestions, inutiles côté navigateur).
export const publicTypes = () =>
  Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, {
    ic: t.ic, label: t.label, lieu: t.lieu, lieuPh: t.lieuPh, rdvPh: t.rdvPh, details: t.details, cats: t.cats,
    meta: Object.fromEntries(t.cats.map((c) => [c, metaOf(k, c)])),
  }]));
