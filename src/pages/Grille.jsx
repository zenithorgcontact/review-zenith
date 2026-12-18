import { PageHeader } from '../components/ui'
import { ERROR_TYPES, PILLARS, PILLAR } from '../lib/constants'

function Block({ n, title, children }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold/40 font-display text-sm font-bold text-gold-light">{n}</span>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <div className="space-y-3 text-[15px] leading-relaxed text-zinc-300">{children}</div>
    </section>
  )
}
const Li = ({ children }) => <li className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />{children}</li>

export default function Grille() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Référence" title="Grille pro" sub="Les critères utilisés pour taguer les VOD. Même langage pour tout le monde, en review comme en game." />

      <div className="card-gold mb-5 p-5 md:p-6">
        <div className="eyebrow mb-2">Les 3 questions avant un fight</div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ['Avantage ?', 'Plaques pleines, nombre (4v3, ennemi cracké, réa en cours chez eux).'],
            ['Couverture / hauteur ?', 'Je peux me cacher pour plaquer, j’ai l’angle ou la hauteur sur eux.'],
            ['Timing OK ?', 'Le gaz ne me presse pas et le risque de third party est faible (pas d’autre squad proche, pas d’UAV ennemi).'],
          ].map(([q, a], i) => (
            <div key={q} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-4">
              <div className="font-display text-2xl font-bold text-gold-light">{i + 1}</div>
              <div className="mt-1 font-semibold text-zinc-100">{q}</div>
              <p className="mt-1.5 text-sm text-zinc-400">{a}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-zinc-200"><b className="text-gold-light">Règle :</b> au moins 2 « oui » sur 3 = fight pris <b>avec avantage</b>. Moins de 2 = on ne force pas : on repositionne, on plaque ou on évite.</p>
      </div>

      <div className="space-y-5">
        <Block n="2" title="Rotation et gaz">
          <ul className="space-y-2">
            <Li>On tourne <b>à l’annonce du cercle</b>, pas quand le gaz bouge. Être en place avant = choisir ses fights.</Li>
            <Li>Rotation par les bords de zone ou par une ligne de couverture (bâtiments, crêtes). Jamais au milieu d’un terrain ouvert sans fumi.</Li>
            <Li>Fin de zone : une position <b>réservée à l’avance</b>, un plan B, et toujours un chemin vers le prochain cercle.</Li>
            <Li>Avant tout fight en bord de zone : où est ma sortie ? Combien de temps avant le gaz ?</Li>
          </ul>
        </Block>

        <Block n="3" title="Positionnement">
          <ul className="space-y-2">
            <Li>Une position se juge sur : couverture pour plaquer, hauteur ou angle unique, et nombre d’angles qui me voient (moins = mieux).</Li>
            <Li>Règle des <b>2 secondes</b> : jamais plus de 2 s à découvert sans couverture ou fumi.</Li>
            <Li><b>Jamais deux peeks au même angle.</b> Après un peek : on change d’angle ou on se replie.</Li>
            <Li>À la manette, on joue les distances où l’aim assist et le mouvement aident : on évite les longues lignes ouvertes face à des snipers.</Li>
          </ul>
        </Block>

        <Block n="4" title="Format de callout">
          <div className="rounded-xl border border-gold/25 bg-gold/[0.05] p-4 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 font-display text-sm font-semibold uppercase tracking-wider">
              {['Direction', 'Distance', 'Nombre', 'État'].map((x, i) => (
                <span key={x} className="flex items-center gap-2"><span className="rounded-lg bg-ink-900 px-3 py-1.5 text-gold-light">{x}</span>{i < 3 && <span className="text-zinc-600">+</span>}</span>
              ))}
            </div>
            <p className="mt-3 font-display text-lg text-zinc-100">« 240, 50 mètres, deux, un cracké sur le toit »</p>
          </div>
          <ul className="space-y-2">
            <Li>Court, factuel, sans émotion. L’info d’abord, le ressenti jamais.</Li>
            <Li>Un seul shotcaller pour les décisions de rotation ; tout le monde donne l’info.</Li>
            <Li>Après un fight : état de chacun (« full », « 1 plaque », « pas de munitions ») et ce qu’on voit autour.</Li>
          </ul>
        </Block>

        <Block n="5" title="Espacement et trade">
          <ul className="space-y-2">
            <Li>Assez proches pour trader (~30-40 m), assez écartés pour ne pas prendre la même grenade ni le même angle.</Li>
            <Li>Système <b>binôme</b> : chacun sait qui il trade. Quand ton binôme engage, tu es prêt sur son angle.</Li>
            <Li>Réa : fumi → un mate tient l’angle → réa. Pas de réa à découvert.</Li>
          </ul>
        </Block>

        <Block n="6" title="Gestion des ressources">
          <ul className="space-y-2">
            <Li>Plaques pleines avant chaque engagement. On ne re-peek pas cracké.</Li>
            <Li>Loot en 10 secondes : plaques, munitions, cash, et on bouge. Un joueur loot, les autres tiennent les angles.</Li>
            <Li>Cash : priorité UAV / rachat / killstreaks utiles à la zone. On annonce ses dépenses.</Li>
          </ul>
        </Block>

        <Block n="7" title="Routine mentale">
          <ul className="space-y-2">
            <Li><b>Reset après une mort :</b> une respiration longue, puis une info utile pour l’équipe (où sont-ils, combien, quel état).</Li>
            <Li><b>Pas de reproche en game.</b> Aucune critique pendant la partie, même justifiée. Elle se fait en review.</Li>
            <Li><b>Débrief après :</b> 1 chose réussie, 1 chose à corriger. Pas plus, pour que ce soit applicable dès la game suivante.</Li>
            <Li>Le tilt se tague comme une erreur : c’est un point de jeu comme un autre, et il se travaille.</Li>
          </ul>
        </Block>

        <section className="card p-5 md:p-6">
          <h2 className="mb-1 text-lg font-semibold">Erreurs → piliers → exercices</h2>
          <p className="mb-4 text-sm text-zinc-400">Chaque type d’erreur alimente un pilier du rapport et déclenche cet exercice dans le plan de travail.</p>
          <div className="divide-y divide-white/[0.06]">
            {ERROR_TYPES.map((e) => (
              <div key={e.id} className="grid gap-1 py-3 md:grid-cols-[220px_1fr] md:gap-4">
                <div>
                  <div className="font-semibold text-zinc-100">{e.label}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500"><span className="h-2 w-2 rounded-full" style={{ background: PILLAR[e.pillar].color }} />{PILLAR[e.pillar].label}</div>
                </div>
                <p className="text-sm text-zinc-300">{e.drill}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-white/[0.06] pt-4 text-xs text-zinc-500">
            {PILLARS.map((p) => <span key={p.id} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.label}</span>)}
          </div>
        </section>
      </div>
    </div>
  )
}
