export type Openings = Record<string, string>

/** Chiave della posizione: pezzi, turno e arrocchi. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 3).join(' ')

let cache: Promise<Openings> | undefined
/** Se l'indice non si carica, l'analisi continua senza riconoscere la teoria. */
export function loadOpenings(): Promise<Openings> {
  cache ??= fetch(new URL('data/openings.json', document.baseURI))
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
  return cache
}

const FAMILY: Record<string, string> = {
  'Ware Opening': 'Apertura Ware', 'Alekhine Defense': 'Difesa Alekhine', 'Benoni Defense': 'Difesa Benoni', 'Benko Gambit': 'Gambetto Benko',
  "Bird Opening": 'Apertura Bird', "Bishop's Opening": "Apertura d'alfiere", 'Bogo-Indian Defense': 'Difesa Bogo-indiana',
  'Caro-Kann Defense': 'Difesa Caro-Kann', 'Catalan Opening': 'Apertura Catalana', 'Danish Gambit': 'Gambetto Danese',
  'Dutch Defense': 'Difesa Olandese', 'English Opening': 'Apertura Inglese', 'English Defense': 'Difesa Inglese',
  'Four Knights Game': 'Partita dei quattro cavalli', 'French Defense': 'Difesa Francese', 'Grünfeld Defense': 'Difesa Grünfeld',
  'Hungarian Opening': 'Apertura Ungherese', 'Indian Defense': 'Difesa Indiana', 'Italian Game': 'Partita Italiana',
  "King's Gambit": 'Gambetto di re', "King's Gambit Accepted": 'Gambetto di re accettato', "King's Gambit Declined": 'Gambetto di re rifiutato',
  "King's Indian Attack": 'Attacco Est-indiano', "King's Indian Defense": 'Difesa Est-indiana', "King's Knight Opening": 'Partita di cavallo di re',
  "King's Pawn Game": 'Partita di re', "King's Pawn Opening": 'Partita di re', 'London System': 'Sistema Londra', 'Modern Defense': 'Difesa Moderna',
  'Nimzo-Indian Defense': 'Difesa Nimzo-indiana', 'Nimzo-Larsen Attack': 'Attacco Nimzo-Larsen', 'Nimzowitsch Defense': 'Difesa Nimzowitsch',
  'Old Indian Defense': 'Difesa Indiana antica', "Owen Defense": 'Difesa Owen', 'Petrov\'s Defense': 'Difesa Russa', 'Russian Game': 'Difesa Russa',
  'Philidor Defense': 'Difesa Philidor', 'Pirc Defense': 'Difesa Pirc', 'Polish Opening': 'Apertura Polacca', 'Ponziani Opening': 'Apertura Ponziani',
  "Queen's Gambit": 'Gambetto di donna', "Queen's Gambit Accepted": 'Gambetto di donna accettato', "Queen's Gambit Declined": 'Gambetto di donna rifiutato',
  "Queen's Indian Defense": 'Difesa Ovest-indiana', "Queen's Pawn Game": 'Partita di donna', 'Réti Opening': 'Apertura Réti', 'Ruy Lopez': 'Partita Spagnola',
  'Scandinavian Defense': 'Difesa Scandinava', 'Scotch Game': 'Partita Scozzese', 'Semi-Slav Defense': 'Difesa Semi-slava', 'Sicilian Defense': 'Difesa Siciliana', 'Closed Sicilian Defense': 'Difesa Siciliana chiusa',
  'Slav Defense': 'Difesa Slava', "Three Knights Opening": 'Partita dei tre cavalli', 'Trompowsky Attack': 'Attacco Trompowsky', "Van't Kruijs Opening": "Apertura Van't Kruijs",
  'Vienna Game': 'Partita Viennese', 'Zukertort Opening': 'Apertura Zukertort', 'Tarrasch Defense': 'Difesa Tarrasch', 'Horwitz Defense': 'Difesa Horwitz',
}
const KIND: [RegExp, string][] = [
  [/^(.+) Variation$/, 'variante $1'], [/^(.+) Attack$/, 'attacco $1'], [/^(.+) Gambit$/, 'gambetto $1'],
  [/^(.+) Defense$/, 'difesa $1'], [/^(.+) System$/, 'sistema $1'],
]

const WORDS: Record<string, string> = {
  Advance: 'variante di avanzata', 'Old Sicilian': 'siciliana antica', Exchange: 'variante di cambio', Classical: 'variante classica', Normal: 'variante normale', Main: 'linea principale',
  Open: 'variante aperta', Closed: 'variante chiusa', Modern: 'variante moderna', 'Two Knights': 'variante dei due cavalli', 'Three Knights': 'variante dei tre cavalli',
  'Four Knights': 'variante dei quattro cavalli', Spanish: 'variante spagnola', Scotch: 'variante scozzese', Italian: 'variante italiana', Traditional: 'linea tradizionale',
  "King's Knight": 'variante di cavallo di re', 'Kings Knight': 'variante di cavallo di re', Berlin: 'difesa berlinese', Dragon: 'variante del Dragone', Symmetrical: 'variante simmetrica',
}

/** chess.com toglie apostrofi e accenti dai nomi: "Kings Pawn Opening". */
const plain = (s: string) => s.normalize('NFD').replace(/['’\u0300-\u036f]/g, '')

export function openingIt(name: string): string {
  if (/^undefined$/i.test(name)) return ''
  // Lichess scrive "Famiglia: variante", chess.com "Famiglia variante".
  const known = name.includes(': ') ? undefined
    : Object.keys(FAMILY).filter((f) => `${plain(name)} `.startsWith(`${plain(f)} `)).sort((a, b) => b.length - a.length)[0]
  const [family, rest] = known ? [known, plain(name).slice(plain(known).length + 1).replace(/\s*\d.*$/, '')] : name.split(': ')
  const base = FAMILY[family] ?? family
  const first = rest?.split(', ')[0]
  if (!first) return base
  const kind = KIND.find(([re]) => re.test(first))
  const it = WORDS[first.replace(/ (Variation|Attack|Defense|System|Line)$/, '')]
  return `${base}, ${it ?? (kind ? first.replace(kind[0], kind[1]) : first)}`
}
