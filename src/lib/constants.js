// Référentiels métier : catégories, verdicts, types d'erreurs, piliers, exercices.

export const MAPS = ['Hajin', 'Verdansk', 'Rebirth Island', 'Zodiac', 'Autre']
export const MODES = ['BR Quads', 'BR Trios', 'BR Duos', 'Resurgence', 'Ranked', 'Scrim', 'Tournoi']
export const SCOUT_MODES = ['BR', 'Résurgence']
// Cartes jouables (celles qui ont une image de référence pour l'analyse et le scouting).
export const PLAY_MAPS = MAPS.filter((m) => m !== 'Autre')
// Couleurs catégorielles validées (fond sombre) pour distinguer les joueurs pros.
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']

export const CATEGORIES = [
  { id: 'fight', label: 'Fight', pillar: 'decision' },
  { id: 'rotation', label: 'Rotation', pillar: 'position' },
  { id: 'position', label: 'Positionnement', pillar: 'position' },
  { id: 'gaz', label: 'Gaz / fin de zone', pillar: 'position' },
  { id: 'comms', label: 'Comms / info', pillar: 'team' },
  { id: 'trade', label: 'Trade / réa', pillar: 'team' },
  { id: 'ressources', label: 'Plaques / loot / cash', pillar: 'resources' },
  { id: 'mental', label: 'Mental / réaction', pillar: 'mental' },
]
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

export const VERDICTS = [
  { id: 'error', label: 'Erreur', short: 'Erreur', cls: 'text-bad border-bad/40 bg-bad/10', dot: 'bg-bad', icon: '✕' },
  { id: 'good', label: 'Bonne action', short: 'Bonne', cls: 'text-good border-good/40 bg-good/10', dot: 'bg-good', icon: '✓' },
  { id: 'key', label: 'Moment clé à revoir en équipe', short: 'Moment clé', cls: 'text-violet-zen border-violet-zen/40 bg-violet-zen/10', dot: 'bg-violet-zen', icon: '★' },
  { id: 'todo', label: 'À trancher', short: 'À trancher', cls: 'text-gold-light border-gold/40 bg-gold/10', dot: 'bg-gold', icon: '?' },
]
export const VERDICT = Object.fromEntries(VERDICTS.map((v) => [v.id, v]))

// Chaque erreur est rattachée à un pilier (pour les rapports) et à un exercice (plan de travail).
export const ERROR_TYPES = [
  { id: 'repeek', label: 'Re-peek du même angle', pillar: 'decision',
    drill: 'Jamais deux peeks au même angle. Après un peek, tu changes d’angle ou tu te replies. Game focus : zéro re-peek sur toute la partie.' },
  { id: 'overpush', label: 'Over-push / chase', pillar: 'decision',
    drill: 'Règle du « 1 knock = stop » : après un knock, tu regardes la minimap et tu attends l’info d’un mate avant de chase. Game focus : annoncer « je push ? » avant chaque poursuite.' },
  { id: 'noplates', label: 'Fight sans plaques', pillar: 'resources',
    drill: 'Routine « plaques d’abord » : 3 plaques avant tout re-engage, même si l’ennemi est low. Game focus : annoncer « full plaques » avant de repeek.' },
  { id: 'thirdparty', label: 'Third party subi', pillar: 'position',
    drill: 'Après chaque fight : 5 secondes de scan (son + minimap + UAV) avant de looter. Rejouer 3 VOD de third party et noter d’où ils sont venus.' },
  { id: 'laterotate', label: 'Rotation tardive', pillar: 'position',
    drill: 'Rotation dès l’annonce du prochain cercle, pas au moment où le gaz bouge. Un joueur désigné « horloge » annonce le timer à 30 s.' },
  { id: 'gas', label: 'Piégé par le gaz', pillar: 'position',
    drill: 'Fixer un point de sortie avant chaque fight en bord de zone. Game focus : toujours connaître ton chemin vers la zone + nombre de masques/self-réa.' },
  { id: 'exposed', label: 'Position à découvert', pillar: 'position',
    drill: 'Règle « couverture à 2 secondes » : ne jamais traverser plus de 2 s de terrain ouvert sans fumi ou couverture. Repérer la prochaine couverture avant de bouger.' },
  { id: 'isolated', label: 'Isolé de l’équipe', pillar: 'team',
    drill: 'Distance max de trade (~30-40 m) avec au moins un mate. Exercice : en game, annoncer sa position toutes les 30 s et vérifier la distance au binôme.' },
  { id: 'notrade', label: 'Pas de trade', pillar: 'team',
    drill: 'Système binôme : chaque joueur a un mate attitré à trader. Quand ton binôme engage, tu es pré-aimé sur son angle, pas en train de looter.' },
  { id: 'unsafe_res', label: 'Réa non sécurisée', pillar: 'team',
    drill: 'Checklist réa : fumi → angle couvert par un mate → réa. Jamais de réa à découvert sans quelqu’un qui tient l’angle.' },
  { id: 'emptycomms', label: 'Comms vides', pillar: 'team',
    drill: 'Format callout obligatoire : direction + distance + nombre + état (ex : « 240, 50 m, 2, un cracké »). Une game focus où chaque contact est annoncé dans ce format.' },
  { id: 'ignoredinfo', label: 'Info ignorée (minimap/UAV/son)', pillar: 'decision',
    drill: 'Coup d’œil minimap toutes les 5 s (compte dans ta tête). Lire chaque UAV à voix haute à l’équipe. Rejouer la VOD et noter l’info disponible avant la mort.' },
  { id: 'longloot', label: 'Loot trop long', pillar: 'resources',
    drill: 'Loot en 10 s max : plaques, munitions, cash, puis on bouge. Un joueur loot pendant que les autres tiennent les angles.' },
  { id: 'tilt', label: 'Tilt', pillar: 'mental',
    drill: 'Routine reset après une mort : 1 respiration longue, 1 info utile pour l’équipe, zéro reproche. Le débrief, c’est après la game.' },
  { id: 'forcedfight', label: 'Fight forcé sans avantage', pillar: 'decision',
    drill: 'Les 3 questions avant chaque fight (avantage ? couverture ? timing gaz/third party ?). Moins de 2 « oui » = on ne prend pas le fight. Game focus : verbaliser les 3 questions.' },
]
export const ERR = Object.fromEntries(ERROR_TYPES.map((e) => [e.id, e]))

export const GOOD_TYPES = [
  { id: 'cleanrotate', label: 'Rotation propre', pillar: 'position' },
  { id: 'goodfight', label: 'Fight bien choisi', pillar: 'decision' },
  { id: 'trade', label: 'Trade réussi', pillar: 'team' },
  { id: 'callout', label: 'Callout clé', pillar: 'team' },
  { id: 'goodpos', label: 'Bonne position', pillar: 'position' },
  { id: 'clutch', label: 'Clutch', pillar: 'mental' },
  { id: 'reset', label: 'Reset propre', pillar: 'resources' },
]
export const GOOD = Object.fromEntries(GOOD_TYPES.map((g) => [g.id, g]))

export const PILLARS = [
  { id: 'decision', label: 'Décision', color: '#338ced' },
  { id: 'position', label: 'Position & rotation', color: '#e76624' },
  { id: 'team', label: 'Équipe & comms', color: '#00a888' },
  { id: 'resources', label: 'Ressources', color: '#d28e05' },
  { id: 'mental', label: 'Mental', color: '#e24d8b' },
]
export const PILLAR = Object.fromEntries(PILLARS.map((p) => [p.id, p]))

export const FIGHT_QUESTIONS = [
  { key: 'fight_adv', label: 'Avantage (plaques / nombre) ?' },
  { key: 'fight_cover', label: 'Couverture / hauteur ?' },
  { key: 'fight_timing', label: 'Timing gaz & risque de third party OK ?' },
]
export const FIGHT_RESULTS = [
  { id: 'won', label: 'Gagné' },
  { id: 'lost', label: 'Perdu' },
  { id: 'trade', label: 'Échange' },
  { id: 'avoided', label: 'Évité' },
]
export const FIGHT_RESULT = Object.fromEntries(FIGHT_RESULTS.map((r) => [r.id, r]))

export const DEFAULT_ROSTER = [
  ['SYNOZ', 'synoz_wz'],
  ['Sosow1.3', 'mln.8323'],
  ['Adill', 'hidaya91'],
  ['Mazza', 'mazza27100'],
  ['Lyso', 'lyzo_rl'],
  ['Tormise.asb', 'tormise_'],
  ['Hadès', 'wzhades'],
  ['P2o', 'p2oeu'],
  ['Zeldris', 'zeldris132217'],
]

// Cartes fournies avec le site (image + zones). Utilisées tant que le coach
// n'a pas envoyé sa propre image ou dessiné ses propres zones.
// Images Hajin et Zodiac : metaradar.gg.
export const MAP_PRESETS = {
  Hajin: {
    image: 'maps/hajin.jpg',
    pois: [{"name": "14th Political Prison", "x": 0.1493, "y": 0.1333, "w": 0.1202, "h": 0.1153}, {"name": "Chang-San Air Base", "x": 0.0456, "y": 0.4633, "w": 0.1617, "h": 0.1412}, {"name": "Cheongun Village", "x": 0.4934, "y": 0.339, "w": 0.097, "h": 0.0678}, {"name": "Mirae General Hospital", "x": 0.5638, "y": 0.4237, "w": 0.0929, "h": 0.0825}, {"name": "Haneul Nuclear Reactor", "x": 0.767, "y": 0.2147, "w": 0.1575, "h": 0.2429}, {"name": "Nurigo Mall", "x": 0.7007, "y": 0.522, "w": 0.0912, "h": 0.0881}, {"name": "The Grid", "x": 0.6385, "y": 0.6158, "w": 0.0912, "h": 0.087}, {"name": "Cheonwang Peak Array", "x": 0.4643, "y": 0.6102, "w": 0.1078, "h": 0.096}, {"name": "Songdo Wharf", "x": 0.7919, "y": 0.6836, "w": 0.0995, "h": 0.096}, {"name": "Deadtown", "x": 0.1534, "y": 0.7006, "w": 0.0954, "h": 0.1017}, {"name": "Imjin Farmland", "x": 0.2819, "y": 0.7345, "w": 0.1161, "h": 0.1243}, {"name": "Wolves Stadium", "x": 0.5887, "y": 0.7322, "w": 0.0929, "h": 0.087}, {"name": "Hajin River Heights", "x": 0.6633, "y": 0.8249, "w": 0.0995, "h": 0.0847}],
  },
  Zodiac: {
    image: 'maps/zodiac.jpg',
    pois: [{"name": "Admin", "x": 0.0217, "y": 0.0857, "w": 0.1848, "h": 0.2326}, {"name": "Solar", "x": 0.2228, "y": 0.0149, "w": 0.163, "h": 0.1922}, {"name": "Old Mines", "x": 0.4511, "y": 0.1464, "w": 0.2772, "h": 0.2326}, {"name": "Dispatch", "x": 0.125, "y": 0.4599, "w": 0.1663, "h": 0.172}, {"name": "Trackline", "x": 0.3804, "y": 0.4195, "w": 0.1793, "h": 0.2428}, {"name": "R&D", "x": 0.6304, "y": 0.4801, "w": 0.1304, "h": 0.1821}, {"name": "Depot", "x": 0.2446, "y": 0.642, "w": 0.1359, "h": 0.1618}, {"name": "Furnace", "x": 0.3913, "y": 0.6925, "w": 0.1283, "h": 0.1618}, {"name": "Sentinel", "x": 0.75, "y": 0.6521, "w": 0.163, "h": 0.1922}, {"name": "Cooling", "x": 0.5924, "y": 0.8483, "w": 0.1489, "h": 0.1517}],
  },
}
