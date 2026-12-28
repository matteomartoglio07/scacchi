/** Variante da imparare, dalla prima mossa. Mosse in notazione inglese: si traducono quando si mostrano. */
export interface Line { name: string; moves: string; why: string }
/** Situazione che può capitare: l'ultima mossa è dell'avversario. */
export interface Case { moves: string; what: string; answer: string; why: string }
export interface Guide { idea: string; plans: string[]; lines: Line[]; cases: Case[] }

const OPEN_WHITE: Guide = {
  idea: 'Con e4 ed e5 il gioco si apre presto. Vince chi sviluppa più in fretta: cavalli, alfieri, arrocco, e solo dopo l’attacco.',
  plans: ['Metti subito sotto pressione il pedone e5 con Cf3.', 'Porta l’alfiere in c4 o in b5 e arrocca entro la settima mossa.', 'Prepara la spinta in d4: è quella che apre il centro a tuo favore.'],
  lines: [
    { name: 'Partita Italiana', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', why: 'La più semplice da ricordare: pezzi su case naturali e alfiere puntato su f7.' },
    { name: 'Partita Scozzese', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3', why: 'Apri il centro subito: meno teoria e gioco diretto.' },
    { name: 'Partita Spagnola', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3', why: 'Più ricca di piani: tieni la pressione sul cavallo che difende e5.' },
  ],
  cases: [
    { moves: 'e4 e5 Nf3 d6', what: 'Difende e5 con il pedone (Philidor).', answer: 'd4', why: 'Il Nero ha chiuso il suo alfiere in f8: apri il centro finché è indietro con lo sviluppo.' },
    { moves: 'e4 e5 Nf3 Nf6', what: 'Non difende e5 e attacca il tuo pedone e4 (Difesa Russa).', answer: 'Nxe5', why: 'Prendi pure. Se poi il Nero gioca d6, torna in f3 con il cavallo.' },
    { moves: 'e4 e5 Nf3 f6', what: 'Difende e5 con il pedone f: è un errore frequente.', answer: 'Nxe5', why: 'Se riprende con fxe5, Dh5+ attacca il re e poi il pedone e5: il Nero crolla.' },
    { moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4', what: 'Lascia il pedone e5 come esca.', answer: 'Nxd4', why: 'Non prendere in e5: Dg5 attaccherebbe cavallo e pedone g2. Cambia i cavalli e resti meglio.' },
    { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', what: 'Attacca il pedone e4.', answer: 'd3', why: 'Difendi e4 con calma, poi arrocca.' },
  ],
}
const FOUR_WHITE: Guide = {
  idea: 'Sviluppi i due cavalli prima di tutto. È un’apertura solida: il vantaggio si costruisce poco alla volta.',
  plans: ['Dopo i cavalli porta l’alfiere in b5, non in c4: in c4 il Nero può catturare in e4.', 'Arrocca presto, poi gioca d3 oppure d4.', 'Tieni d’occhio la casa d5: è il posto migliore per il cavallo in c3.'],
  lines: [
    { name: 'Variante spagnola', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', why: 'La più solida: sviluppo completo in sei mosse.' },
    { name: 'Variante scozzese', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3', why: 'Apre il centro e dà più gioco ai tuoi alfieri.' },
  ],
  cases: [
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Bc5', what: 'Sviluppa l’alfiere invece del secondo cavallo.', answer: 'Nxe5', why: 'Se Cxe5, d4 attacca insieme cavallo e alfiere: riprendi il pezzo e hai il centro.' },
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Bb4', what: 'Attacca il cavallo in c3.', answer: 'Nd5', why: 'Il cavallo va al centro e attacca l’alfiere.' },
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Nd4', what: 'Attacca il tuo alfiere in b5.', answer: 'Ba4', why: 'Conservi l’alfiere e il cavallo in d4 resta esposto.' },
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Nxe4', what: 'Sacrifica il cavallo: dopo Cxe4 arriva d5, che attacca due pezzi.', answer: 'Nxe4', why: 'Prendi comunque: dopo d5 porta l’alfiere in d3 e la posizione è pari.' },
  ],
}
const FOUR_BLACK: Guide = {
  idea: 'Posizione simmetrica: tutti sviluppano. Aspetta il momento giusto per rompere la simmetria.',
  plans: ['Contro Ac4 cerca la cattura in e4 seguita da d5.', 'Arrocca prima di aprire il centro.', 'La spinta in d5, quando riesce, risolve quasi tutti i problemi.'],
  lines: [
    { name: 'Variante spagnola simmetrica', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6', why: 'Sviluppo naturale, facile da ricordare.' },
    { name: 'Variante scozzese', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5', why: 'Restituisci colpo su colpo al centro.' },
  ],
  cases: [
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4', what: 'Alfiere in c4: sembra naturale, ma concede un colpo.', answer: 'Nxe4', why: 'Se Cxe4, d5 attacca alfiere e cavallo: riprendi il pezzo con un bel centro.' },
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5', what: 'Sacrifica un cavallo per il centro.', answer: 'Nxe5', why: 'Prendi il pezzo e torna indietro con calma quando i pedoni avanzano.' },
    { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4', what: 'Apre il centro.', answer: 'exd4', why: 'Cambia e poi sviluppa l’alfiere in b4, contro il cavallo in c3.' },
  ],
}
const OPEN_BLACK: Guide = {
  idea: 'Rispondi a e4 con e5: occupi il centro e liberi subito alfiere e donna. Conta sviluppare senza perdere tempi.',
  plans: ['Difendi e5 con Cc6, poi Cf6 e l’alfiere in c5 o e7.', 'Arrocca entro la settima mossa: la casa debole è f7.', 'Quando sei sviluppato, cerca la spinta in d5.'],
  lines: [
    { name: 'Partita Italiana tranquilla', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', why: 'Pezzi su case naturali e nessun rischio.' },
    { name: 'Difesa dei due cavalli', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6', why: 'Dai un pedone e prendi l’iniziativa.' },
    { name: 'Contro il gambetto di re', moves: 'e4 e5 f4 d5 exd5 exf4 Nf3 Nf6', why: 'Rispondi al centro invece di difendere il pedone.' },
  ],
  cases: [
    { moves: 'e4 e5 Qh5', what: 'Donna fuori subito: attacca e5 e punta f7.', answer: 'Nc6', why: 'Difendi e5. Poi la donna si scaccia guadagnando tempi.' },
    { moves: 'e4 e5 Qh5 Nc6 Bc4', what: 'Minaccia il matto in f7.', answer: 'g6', why: 'Chiudi la strada alla donna, poi Cf6.' },
    { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', what: 'Attacca f7 due volte.', answer: 'd5', why: 'Chiudi la diagonale dell’alfiere. Dopo exd5 gioca Ca5, non Cxd5.' },
    { moves: 'e4 e5 Bc4', what: 'Alfiere in c4 prima del cavallo.', answer: 'Nf6', why: 'Attacchi e4 e copri la casa h5.' },
    { moves: 'e4 e5 Nc3', what: 'Partita Viennese: può seguire f4.', answer: 'Nf6', why: 'Se poi f4, rispondi d5 e non exf4.' },
    { moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', what: 'Offre un pedone per aprire il centro.', answer: 'Bxb4', why: 'Accetta, poi ritira l’alfiere in a5 o e7 quando viene attaccato.' },
  ],
}
const SCOTCH_BLACK: Guide = {
  idea: 'Il Bianco apre il centro alla terza mossa. Tu cambi e attacchi subito i pezzi che ha portato in d4 ed e4.',
  plans: ['Attacca il cavallo in d4 con Ac5, oppure il pedone e4 con Cf6.', 'Arrocca appena puoi: le colonne centrali sono aperte.', 'Cerca la spinta in d5.'],
  lines: [
    { name: 'Con l’alfiere in c5', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7', why: 'Tutti i pezzi premono su d4.' },
    { name: 'Con il cavallo in f6', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5', why: 'Sviluppo rapido e centro liberato.' },
  ],
  cases: [
    { moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4', what: 'Non riprende il pedone e punta f7.', answer: 'Nf6', why: 'Sviluppa e attacca e4 invece di difendere il pedone in più.' },
    { moves: 'e4 e5 Nf3 Nc6 d4 exd4 c3', what: 'Offre un pedone per lo sviluppo.', answer: 'd5', why: 'Rispondi al centro: niente attacco per il Bianco.' },
    { moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nb3', what: 'Attacca il tuo alfiere.', answer: 'Bb6', why: 'L’alfiere resta sulla diagonale che guarda f2.' },
    { moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nxc6', what: 'Cambia i cavalli.', answer: 'Qf6', why: 'Minacci il matto in f2 e riprendi in c6 alla mossa dopo.' },
  ],
}
const SPANISH_BLACK: Guide = {
  idea: 'L’alfiere in b5 preme sul cavallo che difende e5, ma non minaccia ancora di vincere il pedone. Hai tempo per svilupparti.',
  plans: ['Con a6 chiedi subito all’alfiere che cosa vuole fare.', 'Cf6, Ae7 e arrocco, poi b5 e d6 per dare solidità al centro.', 'Più avanti cerca spazio a sinistra con Ca5 e c5.'],
  lines: [
    { name: 'Difesa chiusa', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', why: 'La più affidabile.' },
    { name: 'Difesa berlinese', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6', why: 'Semplifica presto e resta solida.' },
  ],
  cases: [
    { moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', what: 'Cambia l’alfiere per il cavallo.', answer: 'dxc6', why: 'Riprendi verso il bordo: apri la diagonale all’alfiere in c8.' },
    { moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 Nxe5', what: 'Prende il pedone.', answer: 'Qd4', why: 'Attacchi insieme cavallo e pedone e4: lo riprendi subito.' },
  ],
}
const D4_BLACK: Guide = {
  idea: 'Rispondi al pedone di donna con d5 e tieni il centro. È un’apertura solida: prima completi lo sviluppo, poi lo liberi con c5.',
  plans: ['Sviluppa con Cf6, Ae7 e arrocco.', 'La spinta che ti libera è c5: preparala con calma.', 'L’alfiere in c8 è il pezzo difficile: portalo in b7, oppure fuori prima di giocare e6.'],
  lines: [
    { name: 'Gambetto rifiutato', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6', why: 'La difesa classica, adatta a chi gioca già la Francese.' },
    { name: 'Difesa Slava', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', why: 'L’alfiere in c8 esce prima di essere chiuso.' },
    { name: 'Contro il Sistema Londra', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6', why: 'Attacca il centro e offri il cambio dell’alfiere forte.' },
  ],
  cases: [
    { moves: 'd4 d5 c4', what: 'Gambetto di donna: offre il pedone c4.', answer: 'e6', why: 'Tieni il centro. Prendere si può, ma non cercare di conservare il pedone.' },
    { moves: 'd4 d5 Bf4', what: 'Sistema Londra.', answer: 'Nf6', why: 'Sviluppa, poi c5: è il punto dove il Bianco soffre di più.' },
    { moves: 'd4 d5 e4', what: 'Offre un pedone per attaccare.', answer: 'dxe4', why: 'Accetta e sviluppati in fretta senza inseguire altri pedoni.' },
    { moves: 'd4 d5 c4 e6 cxd5', what: 'Cambia al centro.', answer: 'exd5', why: 'Riprendi con il pedone: l’alfiere in c8 è libero.' },
  ],
}
const D4_WHITE: Guide = {
  idea: 'Con d4 prendi spazio al centro, con un pedone già difeso dalla donna. Il gioco è più lento: contano piani e struttura.',
  plans: ['Con c4 metti pressione su d5; con Af4 scegli un sistema più semplice.', 'Sviluppa e3, Cf3, Ad3 e arrocca.', 'Poi cerca la spinta in e4, oppure spazio a sinistra.'],
  lines: [
    { name: 'Gambetto di donna', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3', why: 'Pressione costante sul centro del Nero.' },
    { name: 'Sistema Londra', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3', why: 'Stesse mosse contro quasi tutto: poca teoria.' },
  ],
  cases: [
    { moves: 'd4 d5 c4 dxc4', what: 'Accetta il pedone.', answer: 'e3', why: 'Riprendi il pedone con l’alfiere: il Nero non può tenerlo.' },
    { moves: 'd4 d5 c4 Nf6', what: 'Difende d5 con il cavallo.', answer: 'cxd5', why: 'Dopo Cxd5 il tuo centro avanza guadagnando tempo.' },
    { moves: 'd4 e5', what: 'Gambetto Englund: offre un pedone.', answer: 'dxe5', why: 'Accetta e sviluppati. Attento solo a De7 e Db4+.' },
    { moves: 'd4 d5 c4 c6', what: 'Difesa Slava.', answer: 'Nf3', why: 'Sviluppa e tieni la tensione al centro.' },
  ],
}

const all: [string[], Guide][] = [
  [['black-Difesa Francese'], {
    idea: 'Rispondi a e4 con e6 e subito dopo colpisci il centro con d5. Sei molto solido; il pezzo difficile è l’alfiere in c8, chiuso dai tuoi pedoni.',
    plans: ['Quando il Bianco spinge in e5, attacca la base del suo centro con c5.', 'Premi su d4: Cc6, Db6 e il cavallo di re in e7 o h6.', 'Dai un lavoro all’alfiere in c8: Ad7, oppure b6 e Aa6.'],
    lines: [
      { name: 'Variante di avanzata', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6', why: 'La più frequente a ogni livello: impara c5, Cc6 e Db6 e sai già giocarla.' },
      { name: 'Variante di cambio', moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O', why: 'L’alfiere in c8 è libero: sviluppati e arrocca, la posizione è pari.' },
      { name: 'Variante classica', moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7', why: 'Cambi l’alfiere e poi attacchi con c5.' },
      { name: 'Variante Rubinstein', moves: 'e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6', why: 'Semplice e con poca teoria: vale contro Cc3 e contro Cd2.' },
      { name: 'Variante Tarrasch', moves: 'e4 e6 d4 d5 Nd2 c5 exd5 exd5 Ngf3 Nc6', why: 'Pezzi attivi in cambio di un pedone d5 un po’ solo.' },
    ],
    cases: [
      { moves: 'e4 e6 d4 d5 e5', what: 'Chiude il centro con e5.', answer: 'c5', why: 'Attacca subito d4. Spingere in f6 adesso indebolisce il re.' },
      { moves: 'e4 e6 f4', what: 'Avanza il pedone f invece di quello d.', answer: 'd5', why: 'Il piano non cambia: colpisci e4. Il re bianco è anche più scoperto.' },
      { moves: 'e4 e6 Nf3', what: 'Sviluppa il cavallo e rimanda d4.', answer: 'd5', why: 'Gioca come sempre: se e5, rispondi c5.' },
      { moves: 'e4 e6 d4 d5 Bd3', what: 'Difende e4 con l’alfiere.', answer: 'dxe4', why: 'Dopo Axe4 giochi Cf6 e guadagni un tempo sull’alfiere.' },
      { moves: 'e4 e6 d4 d5 e5 c5 dxc5', what: 'Prende in c5.', answer: 'Nc6', why: 'Attacca e5 e riprendi in c5 con l’alfiere, già sviluppandolo.' },
      { moves: 'e4 e6 Bc4', what: 'Alfiere in c4, come nella Partita Italiana.', answer: 'd5', why: 'Attacchi l’alfiere guadagnando un tempo.' },
    ],
  }],
  [['white-Partita di re', 'white-Partita di cavallo di re', 'white-Partita Italiana', 'white-Partita Scozzese', 'white-Partita Spagnola', 'white-Difesa Philidor', 'white-Difesa Russa', "white-Apertura d'alfiere", 'white-Partita Viennese'], OPEN_WHITE],
  [['white-Partita dei quattro cavalli', 'white-Partita dei tre cavalli'], FOUR_WHITE],
  [['black-Partita dei quattro cavalli', 'black-Partita dei tre cavalli'], FOUR_BLACK],
  [['black-Partita di re', 'black-Partita di cavallo di re', 'black-Partita Italiana', "black-Apertura d'alfiere", 'black-Partita Viennese', 'black-Gambetto di re', 'black-Gambetto di re accettato', 'black-Gambetto di re rifiutato'], OPEN_BLACK],
  [['black-Partita Scozzese'], SCOTCH_BLACK],
  [['black-Partita Spagnola'], SPANISH_BLACK],
  [['black-Partita di donna', 'black-Gambetto di donna', 'black-Gambetto di donna rifiutato', 'black-Gambetto di donna accettato', 'black-Sistema Londra', 'black-Difesa Slava', 'black-Difesa Semi-slava'], D4_BLACK],
  [['white-Partita di donna', 'white-Gambetto di donna', 'white-Gambetto di donna rifiutato', 'white-Gambetto di donna accettato', 'white-Sistema Londra', 'white-Difesa Slava', 'white-Difesa Semi-slava'], D4_WHITE],
  [['white-Difesa Siciliana', 'white-Difesa Siciliana chiusa'], {
    idea: 'Il Nero combatte il centro di lato, con c5. Tu hai più sviluppo e più spazio: usali per attaccare, senza perdere tempo.',
    plans: ['Nella linea aperta gioca Cf3 e d4: hai pezzi attivi e la colonna d.', 'Se non vuoi molta teoria, c3 prepara un centro forte.', 'Attacca sul lato di re prima che il Nero sfondi a sinistra.'],
    lines: [
      { name: 'Siciliana aperta', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2', why: 'La più forte: sviluppo rapido e pezzi al centro.' },
      { name: 'Variante Alapin', moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3', why: 'Poca teoria e un centro solido.' },
      { name: 'Siciliana chiusa', moves: 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6', why: 'Più lenta: tieni chiuso il centro e attacca il re.' },
    ],
    cases: [
      { moves: 'e4 c5 Nf3 Nc6', what: 'Sviluppa il cavallo.', answer: 'd4', why: 'Apri il centro finché sei avanti nello sviluppo.' },
      { moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6', what: 'Attacca e4.', answer: 'Nc3', why: 'Difendi il pedone sviluppando un pezzo.' },
      { moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5', what: 'Scaccia il tuo cavallo.', answer: 'Nb5', why: 'Punti alla casa d6, che il Nero ha appena indebolito.' },
      { moves: 'e4 c5 Nc3 Nc6 Nf3 g6', what: 'Prepara l’alfiere in g7.', answer: 'd4', why: 'Anche se hai iniziato con Cc3 puoi ancora aprire il gioco.' },
    ],
  }],
  [['white-Difesa Francese'], {
    idea: 'Il Nero gioca e6 e d5. Tu decidi il tipo di partita: chiudere con e5, cambiare, oppure difendere e4.',
    plans: ['Se spingi in e5, difendi d4 con c3 e Cf3.', 'Attacca sul lato di re: lì hai più spazio.', 'Lascia chiuso l’alfiere nero in c8: è il suo pezzo peggiore.'],
    lines: [
      { name: 'Variante di avanzata', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3', why: 'Più spazio e un piano chiaro.' },
      { name: 'Variante di cambio', moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O', why: 'Semplice, ma libera l’alfiere del Nero.' },
      { name: 'Variante classica', moves: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4', why: 'Più ambiziosa: centro grande e attacco.' },
    ],
    cases: [
      { moves: 'e4 e6 d4 d5 e5 c5', what: 'Attacca la base del tuo centro.', answer: 'c3', why: 'Sostieni d4 con un pedone.' },
      { moves: 'e4 e6 d4 d5 Nc3 Bb4', what: 'Inchioda il cavallo.', answer: 'e5', why: 'Chiudi il centro e guadagni spazio.' },
      { moves: 'e4 e6 d4 d5 Nc3 dxe4', what: 'Cambia in e4.', answer: 'Nxe4', why: 'Hai un cavallo forte al centro e più spazio.' },
    ],
  }],
  [['white-Difesa Caro-Kann'], {
    idea: 'Il Nero sostiene d5 con c6: è solido. Tu hai più spazio e lo tieni.',
    plans: ['Con e5 guadagni spazio; poi attacca l’alfiere quando esce in f5.', 'Nella variante di cambio metti l’alfiere in d3.', 'Non avere fretta: il Nero ha poche debolezze.'],
    lines: [
      { name: 'Variante di avanzata', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2', why: 'Spazio e sviluppo tranquillo.' },
      { name: 'Variante di cambio', moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4', why: 'Facile da ricordare, alfieri attivi.' },
      { name: 'Variante classica', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6', why: 'Guadagni tempi sull’alfiere.' },
    ],
    cases: [
      { moves: 'e4 c6 d4 d5 e5 c5', what: 'Attacca subito il centro.', answer: 'dxc5', why: 'Prendi: il Nero fatica a riprendere il pedone.' },
      { moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6', what: 'Propone il cambio dei cavalli.', answer: 'Nxf6+', why: 'Rovini la sua struttura di pedoni.' },
    ],
  }],
  [['white-Difesa Scandinava'], {
    idea: 'Il Nero attacca e4 subito e la sua donna esce presto. Tu sviluppi attaccandola.',
    plans: ['Prendi in d5 e guadagna un tempo con Cc3.', 'Metti i pedoni in d4 e i pezzi su Cf3 e Ac4.', 'Cerca occasioni contro la donna: spesso resta senza case.'],
    lines: [
      { name: 'Donna in a5', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4', why: 'Sviluppo naturale con vantaggio.' },
      { name: 'Donna in d8', moves: 'e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3', why: 'Il Nero ha perso due tempi.' },
    ],
    cases: [
      { moves: 'e4 d5 exd5 Nf6', what: 'Non riprende subito il pedone.', answer: 'd4', why: 'Non difenderlo a tutti i costi: prendi il centro.' },
      { moves: 'e4 d5 exd5 Qxd5 Nc3 Qe5+', what: 'Dà scacco con la donna.', answer: 'Be2', why: 'Para sviluppando, poi Cf3 attacca di nuovo la donna.' },
    ],
  }],
  [['white-Difesa Pirc', 'white-Difesa Moderna'], {
    idea: 'Il Nero ti lascia il centro per attaccarlo dopo. Occupalo e sviluppati bene.',
    plans: ['Pedoni in e4 e d4, cavalli in c3 e f3.', 'Arrocca, poi tieni il centro prima di attaccare.', 'Offri il cambio dell’alfiere in g7 con Ae3 e Dd2.'],
    lines: [{ name: 'Variante classica', moves: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O', why: 'Solida: centro forte e re al sicuro.' }],
    cases: [
      { moves: 'e4 g6', what: 'Prepara l’alfiere in g7.', answer: 'd4', why: 'Prendi tutto il centro che ti lascia.' },
      { moves: 'e4 d6 d4 Nf6', what: 'Attacca e4.', answer: 'Nc3', why: 'Difendi e4 sviluppando.' },
    ],
  }],
  [['black-Apertura Inglese'], {
    idea: 'Il Bianco inizia di lato con c4. Tu puoi occupare il centro: con e5, oppure con e6 e d5.',
    plans: ['Occupa il centro con un pedone appena puoi.', 'Sviluppa i cavalli e arrocca: il gioco è lento.', 'La spinta in d5 è quasi sempre buona.'],
    lines: [
      { name: 'Con e5', moves: 'c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6', why: 'Pezzi attivi e gioco facile.' },
      { name: 'Con e6 e d5', moves: 'c4 Nf6 Nc3 e6 Nf3 d5 d4 Be7', why: 'Porta alle stesse posizioni del Gambetto di donna rifiutato.' },
    ],
    cases: [
      { moves: 'c4 Nf6 Nc3 e6 e4', what: 'Prende il centro e minaccia e5.', answer: 'd5', why: 'Rispondi subito al centro. Se e5, d4 attacca il cavallo in c3.' },
      { moves: 'c4 e5 Nc3 Nf6 Nf3', what: 'Attacca e5.', answer: 'Nc6', why: 'Difendi sviluppando.' },
    ],
  }],
  [['black-Difesa Siciliana', 'black-Difesa Siciliana chiusa'], {
    idea: 'Con c5 combatti il centro senza copiare il Bianco. Ottieni la colonna c e gioco a sinistra.',
    plans: ['Cambia in d4: il tuo pedone c vale meno del suo pedone d.', 'Usa la colonna c per torre e donna.', 'Non dimenticare l’arrocco: il Bianco attacca in fretta.'],
    lines: [
      { name: 'Variante Najdorf', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', why: 'La più ricca, ma richiede studio.' },
      { name: 'Variante classica', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', why: 'Sviluppo naturale.' },
      { name: 'Contro l’Alapin', moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4', why: 'Attacca subito il pedone e4.' },
    ],
    cases: [
      { moves: 'e4 c5 Bc4', what: 'Alfiere in c4 presto.', answer: 'e6', why: 'Chiudi la diagonale e prepari d5 con guadagno di tempo.' },
      { moves: 'e4 c5 d4', what: 'Offre un pedone per lo sviluppo.', answer: 'cxd4', why: 'Prendi. Se poi c3, puoi anche rifiutare con Cf6.' },
      { moves: 'e4 c5 c3', what: 'Prepara d4.', answer: 'Nf6', why: 'Attacca e4 adesso che Cc3 non è possibile.' },
    ],
  }],
  [['black-Difesa Caro-Kann'], {
    idea: 'Sostieni d5 con c6, senza chiudere l’alfiere in c8: solido e facile da ricordare.',
    plans: ['Porta l’alfiere in f5 o g4 prima di giocare e6.', 'Poi e6, Cd7, Cf6 e arrocco.', 'Colpisci il centro con c5 quando sei pronto.'],
    lines: [
      { name: 'Variante classica', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7', why: 'Alfiere fuori e struttura sana.' },
      { name: 'Variante di avanzata', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5', why: 'Prima l’alfiere, poi l’attacco al centro.' },
      { name: 'Variante di cambio', moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6', why: 'Posizione pari e comoda.' },
    ],
    cases: [
      { moves: 'e4 c6 Nf3', what: 'Rimanda d4.', answer: 'd5', why: 'Il piano resta lo stesso.' },
      { moves: 'e4 c6 Bc4', what: 'Alfiere in c4.', answer: 'd5', why: 'Lo attacchi guadagnando un tempo.' },
    ],
  }],
]
const BY_ID = new Map(all.flatMap(([ids, g]) => ids.map((id) => [id, g] as const)))
/** Inizi che lasciano il centro all'avversario: invece di altre varianti si propone un'apertura più solida. */
const WEAK = /^(Apertura Ware|Ware|Crab|Grob|K[áa]das|Amar|Barnes|Clemenz|Anderssen|Sodium|Borg|Fred|Carr|Goldsmith|Lemming|Duras|Global|Ware Defense|Creepy Crawly|Gedult|Venezolana|Saragossa)\b/
const poor = (white: boolean): Guide => ({
  idea: `Questo inizio si gioca di rado, perché ${white ? 'non occupa il centro e regala un tempo' : 'lascia il centro all’avversario'}. Puoi usarlo per sorprendere, ma per migliorare conviene un’apertura più solida.`,
  plans: ['Con la prima mossa occupa il centro: libera anche un alfiere e la donna.', 'Poi sviluppa cavalli e alfieri, e arrocca.'],
  lines: (white ? OPEN_WHITE : OPEN_BLACK).lines, cases: [],
})
export const guideFor = (id: string): Guide | undefined => BY_ID.get(id) ?? (WEAK.test(id.slice(6)) ? poor(id.startsWith('white')) : undefined)
export const GUIDES = all.map(([ids, guide]) => ({ ids, guide }))
