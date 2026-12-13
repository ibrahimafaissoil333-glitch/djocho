// Les types de sortie : ce qu'on demande pour le rendez-vous, les rubriques de la liste
// et la liste proposée à la création. Une seule source, lue par le serveur et envoyée au site.
// Chaque suggestion : [rubrique, nom, quantité].

export const TYPES = {
  piquenique: {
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
    label: "Restaurant",
    lieu: "Quel restaurant ?", lieuPh: "ex : nom et adresse du restaurant",
    rdvPh: "ex : devant le restaurant",
    details: [{ k: "reservation", label: "Réservé au nom de", ph: "ex : Awa" }],
    cats: ["RÉSERVATION", "TRANSPORT"],
    suggest: [["RÉSERVATION", "Appeler pour réserver", ""], ["TRANSPORT", "Voiture (places libres)", ""]],
  },
  anniversaire: {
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
  plage: {
    label: "Plage",
    lieu: "Quelle plage ?", lieuPh: "ex : nom de la plage",
    rdvPh: "ex : parking de la plage",
    details: [],
    cats: ["BOISSONS", "À MANGER", "MATÉRIEL", "JEUX"],
    suggest: [
      ["BOISSONS", "Eau", ""], ["BOISSONS", "Glacière", ""],
      ["À MANGER", "Sandwichs", ""], ["À MANGER", "Fruits", ""],
      ["MATÉRIEL", "Parasol", ""], ["MATÉRIEL", "Serviettes", "chacun"], ["MATÉRIEL", "Crème solaire", ""],
      ["JEUX", "Ballon", ""], ["JEUX", "Raquettes", ""], ["JEUX", "Jeu de cartes", ""],
    ],
  },
  sport: {
    label: "Sport / match",
    lieu: "Quel terrain ?", lieuPh: "ex : city-stade ou salle, adresse",
    rdvPh: "ex : devant le terrain",
    details: [{ k: "sport", label: "Sport", ph: "ex : foot, basket" }],
    cats: ["MATÉRIEL", "EAU", "ÉQUIPES"],
    suggest: [
      ["MATÉRIEL", "Ballon", ""], ["MATÉRIEL", "Chasubles", ""], ["MATÉRIEL", "Plots", ""],
      ["EAU", "Bouteilles d'eau", ""], ["ÉQUIPES", "Faire les équipes", ""],
    ],
  },
  autre: {
    label: "Autre sortie",
    lieu: "Où ?", lieuPh: "ex : lieu de la sortie",
    rdvPh: "ex : point de rencontre",
    details: [],
    cats: ["À APPORTER", "À FAIRE"],
    suggest: [],
  },
};

// Ce qu'on envoie au site (sans les suggestions, inutiles côté navigateur).
export const publicTypes = () =>
  Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, {
    label: t.label, lieu: t.lieu, lieuPh: t.lieuPh, rdvPh: t.rdvPh, details: t.details, cats: t.cats,
  }]));
