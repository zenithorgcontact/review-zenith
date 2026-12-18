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

## Analyse automatique des lives (gratuit)

Le dossier `analyzer/` contient le serveur d'analyse. Il ne fait appel à **aucune IA payante** : il lit l'image du stream (OCR hors ligne et reconnaissance de la minimap) sur ta propre machine ou un petit serveur.

Ce qu'il fait :
- **Découpe d'un live en games** : repère les écrans de déploiement et de fin (« Éliminé », victoire, classement) et lit le top final.
- **Moments à trancher** : repère les kills, knocks, morts, réas, redéploiements et alertes de gaz, et les regroupe en moments. Ils arrivent dans la timeline avec le verdict « À trancher » et le badge « Auto ». Le coach décide ensuite si c'est une erreur ou une bonne action.
- **Tracé des déplacements et affiche de fin de game** : compare la minimap à l'image complète de la carte pour retrouver la position du joueur, trace le parcours (atterrissage, fights, mort) et génère une affiche 1080×1350.
- **Scouting** : sur le live d'un pro, repère où il atterrit à chaque game et ajoute le drop à la page Scouting.

Limites à connaître :
- Il ne voit que l'écran du streamer (un seul point de vue), pas les comms ni les autres joueurs.
- Il ne juge pas : il repère les moments, c'est l'équipe qui tranche.
- Les zones de l'écran (minimap, bandeau de kill) sont réglées par défaut et doivent être **calibrées sur une vraie VOD** (voir plus bas).
- Les rediffs Twitch expirent : lance l'analyse avant.
- Compter quelques minutes par game, selon la machine.

### 1. Préparer la base
Relance `supabase/schema.sql` dans l'éditeur SQL (la fin du fichier ajoute les tables `lives`, `jobs`, `maps`, `drops` et les buckets de stockage).

### 2. Ajouter les cartes
Dans le site : **Scouting → Gérer les cartes et zones**. Pour chaque carte, envoie une capture de la carte tactique en jeu (carte complète, sans zoom), puis dessine les zones (Control Center, etc.) : deux clics, coin à coin.

### 3. Lancer le serveur d'analyse
Il lui faut deux variables d'environnement, à ne **jamais** mettre dans le code ni dans le site :
- `SUPABASE_URL` : l'URL du projet ;
- `SUPABASE_SERVICE_KEY` : la clé `service_role` (Supabase → Project Settings → API).

Avec Docker (le plus simple, sur un petit serveur ou un PC) :
```bash
cd analyzer
docker build -t zenith-analyzer .
docker run -d --restart unless-stopped -e SUPABASE_URL=... -e SUPABASE_SERVICE_KEY=... zenith-analyzer
```

Sans Docker (Python 3.10+ et ffmpeg installés) :
```bash
cd analyzer
pip install -r requirements.txt
SUPABASE_URL=... SUPABASE_SERVICE_KEY=... python -m zenith_analyzer worker
```

Le serveur n'ouvre aucun port : il interroge la table `jobs` toutes les quelques secondes. Dans le site, **Sessions → Importer un live**, colle la rediff, puis choisis la game à analyser.

### 4. Calibrer sur une vraie VOD
```bash
python -m zenith_analyzer calibrate "<lien de la rediff>" --at 1500 --out calibration.png
```
L'image montre les zones lues (minimap, centre, bandeau). Si elles ne tombent pas au bon endroit, ajuste `regions` dans `analyzer/config.json` (valeurs en fraction de l'écran : x, y, largeur, hauteur). Les mots-clés reconnus (FR et EN) sont aussi dans ce fichier.

### Utilisation en ligne de commande (sans Supabase)
```bash
python -m zenith_analyzer split "<lien>"                       # liste les games
python -m zenith_analyzer run "<lien>" --out resultats/ --maps-dir cartes/   # analyse tout
```
Chaque game produit `analyse.json` et `affiche.png`.

## Notes

- Embed Twitch : Twitch exige que le domaine du site soit déclaré (`parent`) ; l'app l'envoie automatiquement. Le site doit être servi en HTTPS (ou `localhost`).
- L'URL du webhook est stockée dans la table `settings`, accessible uniquement aux coachs.
