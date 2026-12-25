# MonCoach

Application de coaching sportif installable sur téléphone : espace coach, espace élève.

## Mise en ligne, pas à pas

Compte environ une heure la première fois. Aucune ligne de code à écrire.

### 1. La base de données (Supabase)

1. Crée un compte sur supabase.com, puis **New project**.
2. Région : choisis l'Union européenne (par exemple **Paris** ou **Frankfurt**). Elle ne se change plus ensuite.
3. Ouvre **SQL Editor**, colle tout le contenu de `supabase/migrations/0001_init.sql`, puis **Run**. Fais ensuite pareil avec `0002_calendrier.sql`, puis `0003_athlete.sql`, `0004_fond.sql`, `0005_couleur_texte.sql`, `0006_position.sql` et `0007_couleurs_photo.sql`. À faire une seule fois.
4. Dans **Authentication**, réglages de connexion : désactive l'inscription libre (**Allow new users to sign up**). Tes invitations continuent de fonctionner.
5. Dans **Project Settings > API Keys**, garde la page ouverte : tu auras besoin de l'adresse du projet, de la clé *publishable* et de la clé *secret*.

### 2. L'hébergement (Vercel)

1. Crée un compte sur vercel.com avec ton compte GitHub, puis **Add New > Project** et choisis ce dépôt.
2. Avant de lancer, ouvre **Environment Variables** et ajoute :

| Nom | Valeur |
|---|---|
| `SUPABASE_URL` | l'adresse du projet, `https://….supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | la clé publishable |
| `SUPABASE_SECRET_KEY` | la clé secret (**ne la donne à personne**) |
| `SETUP_CODE` | un code que tu inventes, 12 caractères minimum |

3. **Deploy**. Vercel te donne l'adresse de ton app.

L'offre gratuite de Vercel est réservée à un usage non commercial : prends l'offre payante si tu factures ton coaching.

### 3. Ton compte coach

1. Ouvre `https://ton-adresse/installation`, saisis ton `SETUP_CODE` et crée ton compte. La page se ferme ensuite définitivement.
2. **Mon app** : nom, logo, couleurs, textes, et tes coordonnées pour la politique de confidentialité.
3. **Exercices** : ajoute les 25 exercices de base, ou les tiens.
4. **Programmes** : crée un modèle.
5. **Élèves** : invite quelqu'un, envoie-lui le lien, assigne-lui le modèle.

Teste d'abord avec un faux élève et ton propre téléphone.

### 4. Facultatif : invitations envoyées automatiquement par email

Sans ce réglage, tu copies le lien ou l'envoies par WhatsApp. Pour l'envoi automatique : compte sur resend.com, vérifie ton nom de domaine, puis ajoute dans Vercel `RESEND_API_KEY` et `EMAIL_FROM` (ex. `Coach <coach@ton-domaine.fr>`) et relance un déploiement.

## Bon à savoir

- **Sauvegardes** : l'offre gratuite de Supabase met en pause les projets inactifs et n'inclut pas de sauvegarde automatique. Vérifie les offres avant d'accueillir de vrais élèves.
- **Mot de passe coach oublié** : dans Supabase, **SQL Editor** :
  `update auth.users set encrypted_password = extensions.crypt('NOUVEAU', extensions.gen_salt('bf')) where email = 'ton@email';`
  puis change-le dans **Mon app**.
- **RGPD** : export et suppression sont sur la fiche de chaque élève. Il te reste à renseigner tes coordonnées, accepter les contrats de sous-traitance (DPA) de Supabase et Vercel, et tenir ton registre des traitements.
- L'icône déjà installée sur un téléphone peut garder l'ancien logo jusqu'à réinstallation.

## Pour un développeur

Next.js, TypeScript, Tailwind CSS, Supabase. Copier `.env.example` vers `.env.local`, puis `npm install` et `npm run dev`.

- `npm test` : isolation des données et parcours navigateur, sur une base Docker jetable (Playwright requis).
- Chaque modification publiée s'annonce dans l'application : ajouter une entrée en tête de `src/lib/nouveautes.ts`.
- Paliers des niveaux : `scripts/paliers.py` les recalcule depuis les données ouvertes d'OpenStreetlifting (CC0).
- `npm run demo` : 1 coach, 2 élèves, 1 programme. Refuse de s'exécuter si la base contient déjà des comptes. Ne pas l'utiliser en production.
- L'autorisation repose sur les règles RLS de `supabase/migrations`. Le client `admin()` les ignore : il est réservé aux comptes, aux liens d'accès et à l'icône.
