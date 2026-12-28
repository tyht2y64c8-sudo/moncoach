/**
 * Nouveautés annoncées dans l'application, la plus récente en premier.
 * Ajouter une entrée à chaque modification publiée : c'est elle qui déclenche le pop-up.
 * L'identifiant (date puis numéro) doit être plus grand que le précédent.
 */
type Note = { id: string; title: string; eleve: string[]; coach: string[] };
export const NOTES: Note[] = [
  {
    id: "2026-12-28.1", title: "Tu restes connecté",
    eleve: ["Déjà connecté ? Ton lien d'invitation ouvre directement ton espace, sans redemander de mot de passe."],
    coach: ["Un élève déjà connecté qui retouche son lien d'invitation arrive directement dans son espace."],
  },
  {
    id: "2026-12-26.1", title: "Défilement plus fluide",
    eleve: ["Le bas de l'écran ne saute plus quand tu défiles."],
    coach: ["Le bas de l'écran ne saute plus quand on défile, sur toutes les pages."],
  },
  {
    id: "2026-12-25.5", title: "L'app prend les couleurs de ta photo",
    eleve: ["Choisis une photo de fond : boutons, cartes et menu prennent ses couleurs."],
    coach: ["L'app prend les couleurs de la photo de fond, chez toi et chez chaque élève."],
  },
  {
    id: "2026-12-25.4", title: "Des niveaux basés sur la compétition",
    eleve: ["Les paliers viennent maintenant de vrais résultats de compétition, dans ta catégorie. Ton niveau peut avoir changé."],
    coach: ["Les paliers viennent maintenant d'OpenStreetlifting, catégorie par catégorie. Des niveaux peuvent avoir changé."],
  },
  {
    id: "2026-12-25.3", title: "Ta catégorie se remplit seule",
    eleve: ["Note ton poids dans Progrès : ta catégorie et tes paliers s'adaptent."],
    coach: ["La catégorie de tes élèves suit leur dernier poids noté. Tu peux la fixer dans leur fiche."],
  },
  {
    id: "2026-12-25.2", title: "Ton programme au bon jour",
    eleve: ["Dis où tu en es : ton programme se cale sur ta prochaine séance."],
    coach: ["L'app demande à chaque élève sa semaine et sa séance, puis cale son programme. Tu le vois dans son dossier Programme."],
  },
  {
    id: "2026-12-25.1", title: "10 niveaux à débloquer",
    eleve: ["De Débutant à Saiyan : un niveau par mouvement et un pour ton total, dans Progrès.", "Chaque niveau franchi se fête, avec une image à partager."],
    coach: ["Tes élèves ont des niveaux, de Débutant à Saiyan, par mouvement et sur le total.", "Retrouve-les dans leur dossier Records et dans Records de l'équipe."],
  },
  {
    id: "2026-12-24.3", title: "Tout en transparence",
    eleve: ["Cartes, menu et boutons laissent voir ton fond."],
    coach: ["Cartes, menu et boutons laissent voir le fond, chez toi et chez tes élèves."],
  },
  {
    id: "2026-12-24.2", title: "Barre du bas transparente",
    eleve: ["La barre du bas laisse voir ton fond."],
    coach: ["La barre du bas laisse voir le fond, chez toi et chez tes élèves."],
  },
  {
    id: "2026-12-24.1", title: "Ton application évolue",
    eleve: [
      "Fais défiler les jours sur l'accueil : touche un jour pour voir sa séance.",
      "Pendant la séance, les exercices s'ouvrent un par un.",
      "Choisis ta photo de fond et la couleur du texte dans Profil.",
      "Nouveau menu circulaire et relief animé.",
    ],
    coach: [
      "Alerte quand un élève a fini son programme.",
      "Un dossier par élève, avec tout son suivi.",
      "Tes élèves peuvent faire défiler leurs jours sur l'accueil.",
      "Ce pop-up annonce les nouveautés, à toi et à tes élèves.",
    ],
  },
];
export const LATEST = NOTES[0].id;
