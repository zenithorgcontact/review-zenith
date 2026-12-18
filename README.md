# ZENITH — Salle de review

Plateforme d'analyse de VOD Warzone pour la structure ZENITH. Objectif : faire progresser le **game sense** et le **mental**, pas la visée.

React + Tailwind (Vite) · Supabase (auth, base de données, RLS) · Interface 100 % en français · Responsive mobile.

---

## Démarrage rapide (mode démo)

```bash
npm install
npm run dev
```

Sans configuration Supabase, l'app démarre en **mode démo** : les données sont stockées dans le navigateur (localStorage), avec 4 sessions d'exemple. Sur l'écran de connexion, on choisit « Coach » ou un joueur du roster.

## Brancher Supabase (production)

1. Crée un projet sur supabase.com.
2. **SQL Editor** → colle et exécute `supabase/schema.sql`.
   Ce script crée les tables, les règles d'accès (RLS), le trigger d'inscription et le roster par défaut.
3. **Authentication → Providers**
   - *Email* : activé (mot de passe + lien magique).
   - *Discord* : crée une application sur discord.com/developers → OAuth2, copie le Client ID et le Secret dans Supabase, et ajoute l'URL de callback Supabase (`https://<projet>.supabase.co/auth/v1/callback`) dans les redirects Discord.
4. **Authentication → URL Configuration** : ajoute l'URL du site (ex. `https://review.zenith.gg`) dans *Site URL* et *Redirect URLs*.
5. Copie `.env.example` en `.env` et remplis-le :
   ```
   VITE_SUPABASE_URL=https://<projet>.supabase.co
   VITE_SUPABASE_ANON_KEY=<clé anon publique>
   ```
6. `npm run build` → déploie le dossier `dist/` sur n'importe quel hébergeur statique (Cloudflare Pages, Vercel, Netlify…). L'app utilise un routage par hash (`#/…`) : aucune règle de réécriture n'est nécessaire.

### Rôles

- **Le premier compte créé devient Coach/Admin.** Les suivants sont Joueurs.
- À l'inscription, un compte est **lié automatiquement** à un joueur du roster si son pseudo Discord (ou son email) correspond. Sinon, le coach le lie dans **Roster → Comptes connectés & rôles** (on peut aussi y promouvoir d'autres coachs).
- **Coach** : gère tout (sessions, tags, roster, débriefs, webhook).
- **Joueur** : voit uniquement les sessions où il apparaît, leurs tags, son propre rapport et ses débriefs. Ces règles sont appliquées côté base (RLS), pas seulement dans l'interface.

## Structure des données

| Table | Contenu |
|---|---|
| `roster` | Joueurs de la structure : pseudo, Discord, email optionnel, actif |
| `players` | Comptes connectés (1 par utilisateur) : rôle `coach`/`player`, lien vers `roster` |
| `sessions` | Titre, lien VOD, carte, mode, date, top final, `player_ids` (joueurs présents) |
| `tags` | Timestamp (s), joueurs / équipe, catégorie, verdict, types d'erreur / de bonne action, 3 questions de fight, résultat, note « ce qu'il fallait faire » |
| `debriefs` | Fiche de débrief : 1 chose réussie, 1 chose à corriger |
| `settings` | Webhook Discord (lisible par le coach uniquement) |

## Comment sont calculés les rapports

- **5 piliers** : Décision, Position & rotation, Équipe & comms, Ressources, Mental.
  Chaque type d'erreur / de bonne action est rattaché à un pilier (ex. *fight sans plaques* → Ressources). Sans type coché, c'est la catégorie du tag qui compte. Score du pilier = bonnes actions ÷ (bonnes + erreurs). Les « moments clés » n'entrent pas dans les scores.
- **Fights** : tags de catégorie *Fight* avec un résultat. Taux de victoire = gagnés ÷ (gagnés + perdus + échanges) ; les fights *évités* sont comptés à part.
- **Avantage** : au moins 2 « oui » sur les 3 questions. Le rapport compare le **taux de victoire avec et sans avantage** (indicateur principal du game sense).
- **Plan de travail** : les 3 erreurs les plus fréquentes, avec l'exercice associé (voir `src/lib/constants.js`, modifiable).
- **Évolution** : scores par pilier et score global, session par session.

## Fonctions

- Lecteur VOD intégré (Twitch / YouTube) + bouton **« Taguer maintenant »** (raccourci clavier `T`) qui récupère le timestamp courant.
- Timeline filtrable (joueur, catégorie, verdict), timestamps cliquables qui font sauter la VOD au bon moment.
- **Copier pour Discord** (session, rapport joueur, rapport d'équipe, débrief) avec liens horodatés vers la VOD.
- **Webhook Discord** optionnel (Réglages), messages découpés automatiquement sous la limite de 2000 caractères.
- **Export PDF** : bouton « Exporter en PDF », puis « Enregistrer au format PDF » dans la fenêtre d'impression (mise en page claire dédiée à l'impression).
- Page **Grille pro** : les critères de référence.

## Notes

- Embed Twitch : Twitch exige que le domaine du site soit déclaré (`parent`) ; l'app l'envoie automatiquement. Le site doit être servi en HTTPS (ou `localhost`).
- L'URL du webhook est stockée dans la table `settings`, accessible uniquement aux coachs.
