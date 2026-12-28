/** Una pagina del libro: la scacchiera si ferma su `at` (es. "17w" = dopo la 17ª mossa del Bianco). */
export interface BookPage {
  at: string
  text: string
  /** Il lettore prova a indovinare l'ultima mossa della pagina prima di leggerla. */
  guess?: string
}

export interface BookGame {
  id: string
  title: string
  white: string
  black: string
  place: string
  year: number
  result: '1-0' | '0-1'
  lesson: string
  intro: string
  moves: string
  pages: BookPage[]
}

export interface Chapter {
  title: string
  about: string
  games: BookGame[]
}

export const CHAPTERS: Chapter[] = [
  {
    title: "L'epoca romantica",
    about: "Nell'Ottocento si giocava per attaccare: rifiutare un sacrificio sembrava quasi una scortesia.",
    games: [
      {
        id: 'opera', title: "Una sera all'Opera", white: 'Paul Morphy', black: 'Duca di Brunswick e conte Isouard',
        place: 'Parigi', year: 1858, result: '1-0', lesson: 'Sviluppa tutti i pezzi, poi attacca',
        intro: "Morphy gioca in un palco dell'Opera di Parigi, contro due nobili che si consultano tra loro. È la partita più usata per insegnare lo sviluppo: ogni mossa del Bianco porta in gioco un pezzo nuovo.",
        moves: '1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#',
        pages: [
          { at: '3b', text: "Il Nero difende il pedone e5 in modo passivo e poi inchioda il cavallo. Sembra attivo, ma il Bianco può prendere in e5: per riprendere, il Nero dovrà cedere l'alfiere." },
          { at: '6b', text: "Il Nero ha cambiato l'alfiere e non ha ancora un pezzo ben piazzato. Il Bianco ha donna e alfiere puntati su f7, la casa più debole: all'inizio la difende solo il re." },
          { at: '7b', text: 'La donna in b3 attacca due cose insieme: f7 e b7. Il Nero salva f7, ma la donna in e7 chiude la strada al proprio alfiere.' },
          { at: '9w', text: 'Morphy poteva prendere in b7. Preferisce sviluppare ancora: il cavallo f6 è inchiodato davanti alla donna e quasi tutti i pezzi bianchi giocano.' },
          { at: '10w', guess: 'Il Nero ha appena attaccato l’alfiere con b5. Ritirarsi non è obbligatorio.', text: "Il cavallo si sacrifica per due pedoni. In cambio si aprono le linee verso il re nero, rimasto al centro. Contro un re non arroccato, le linee aperte valgono più di un pezzo." },
          { at: '12w', text: "L'arrocco lungo è una mossa d'attacco: il re va al sicuro e la torre arriva subito sulla colonna d, contro il cavallo inchiodato in d7." },
          { at: '14w', text: "Una torre se n'è andata, ma arriva la seconda. Guarda il lato di re del Nero: alfiere e torre non hanno mai mosso. In pratica il Bianco gioca con più pezzi." },
          { at: '16w', guess: 'Il Bianco ha un matto in due mosse. Comincia con uno scacco.', text: 'La donna si offre in b8. Il cavallo è costretto a prenderla e così abbandona la difesa di d8.' },
          { at: '17w', text: "Scacco matto con torre e alfiere, gli ultimi due pezzi rimasti al Bianco. Tutti gli altri sono serviti ad aprire la strada." },
        ],
      },
      {
        id: 'immortale', title: "L'Immortale", white: 'Adolf Anderssen', black: 'Lionel Kieseritzky',
        place: 'Londra', year: 1851, result: '1-0', lesson: 'I pezzi attivi valgono più dei pezzi catturati',
        intro: 'Una partita amichevole, giocata a margine del grande torneo di Londra. Anderssen cede entrambe le torri, un alfiere e infine la donna, e dà matto con i tre pezzi leggeri che gli restano.',
        moves: '1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#',
        pages: [
          { at: '3b', text: 'È il Gambetto di re: il Bianco cede il pedone f per aprire la colonna e conquistare il centro. Il Nero dà subito scacco con la donna e impedisce l’arrocco.' },
          { at: '6b', text: 'La donna nera è uscita presto e ora è costretta a spostarsi. Ogni volta che la attacca, il Bianco sviluppa un pezzo e il Nero perde tempo.' },
          { at: '11w', guess: "L'alfiere in b5 è attaccato. Anderssen lo lascia lì e prepara la caccia alla donna.", text: 'La torre sostiene il pedone g e l’alfiere resta in presa. L’idea è spingere i pedoni h e g e togliere case alla donna nera.' },
          { at: '14b', text: 'Il Nero ha dovuto riportare il cavallo in g8 per liberare una via di fuga alla donna. Ha un pezzo in più, ma nessuno dei suoi pezzi è sviluppato bene.' },
          { at: '17w', text: 'Il cavallo salta al centro, attacca la donna e guarda la casa c7. Il pedone b2 è in presa: il Bianco non se ne preoccupa.' },
          { at: '18w', guess: 'Il Bianco ha due torri indifese. La mossa celebre non ne protegge nessuna.', text: "È la mossa più famosa della partita: l'alfiere toglie case al re e lascia entrambe le torri alla donna. I motori moderni indicano continuazioni più precise, ma nessuna è così ricordata." },
          { at: '19w', text: 'Il pedone in e5 chiude la diagonale tra la donna nera e il pedone g7. La donna, andata a catturare in un angolo, non può più tornare a difendere.' },
          { at: '20b', text: 'Il Nero ha due torri e un alfiere in più. Il suo re però è solo: i pezzi che potrebbero aiutarlo sono ancora sulle case di partenza.' },
          { at: '22w', guess: 'Matto in due: serve un sacrificio che distolga il cavallo g8.', text: 'La donna costringe il cavallo a prendere in f6. Così la casa e7 non è più controllata.' },
          { at: '23w', text: 'Scacco matto. Due cavalli e un alfiere circondano il re, mentre quasi tutti i pezzi neri guardano.' },
        ],
      },
      {
        id: 'sempreverde', title: 'La Sempreverde', white: 'Adolf Anderssen', black: 'Jean Dufresne',
        place: 'Berlino', year: 1852, result: '1-0', lesson: 'Il doppio scacco non si può parare',
        intro: 'Un anno dopo l’Immortale, Anderssen crea un secondo capolavoro. Nasce da un Gambetto Evans: un pedone in cambio di tempo e centro.',
        moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#',
        pages: [
          { at: '4w', text: "Il Gambetto Evans: il pedone b attira l'alfiere, così il Bianco può spingere c3 e d4 guadagnando tempo." },
          { at: '7b', text: 'Il Bianco ha arroccato, il Nero ha due pedoni in più. Il conto però va fatto anche sui pezzi pronti a giocare, e lì il Bianco è avanti.' },
          { at: '10b', text: 'La torre occupa la colonna e, dove si trova ancora il re nero. Finché il Nero non arrocca, quella colonna è un pericolo.' },
          { at: '13b', text: 'Il Nero restituisce un pedone per attivare la torre. Le sue forze puntano contro il re bianco: sarà una corsa.' },
          { at: '17w', guess: 'Il cavallo può aprire la colonna e con uno scacco.', text: 'Il cavallo si sacrifica in f6. Dopo la presa e la ripresa in f6, la torre e1 punta direttamente contro il re.' },
          { at: '19w', text: 'Una mossa tranquilla in mezzo alla battaglia: anche l’ultima torre entra in gioco. Il Bianco lascia prendere il cavallo f3 perché ha visto più lontano.' },
          { at: '20w', guess: 'Tutto è pronto: la colonna e è aperta.', text: 'La torre elimina il cavallo che riparava il re sulla colonna e. Da qui in poi ogni mossa bianca è uno scacco.' },
          { at: '21w', text: 'La donna si sacrifica per trascinare il re allo scoperto sulla colonna d.' },
          { at: '22w', text: "Doppio scacco: l'alfiere dà scacco e, spostandosi, scopre quello della torre in d1. Contro due scacchi insieme si può solo muovere il re." },
          { at: '24w', text: 'Matto con i due alfieri e il pedone f6. Il Nero era a una mossa dal dare matto a sua volta.' },
        ],
      },
    ],
  },
  {
    title: 'I grandi maestri',
    about: 'Dal 1889 al 1956: i sacrifici non sono più scommesse, ma calcoli che diventano modelli da imparare.',
    games: [
      {
        id: 'due-alfieri', title: 'I due alfieri', white: 'Emanuel Lasker', black: 'Johann Bauer',
        place: 'Amsterdam', year: 1889, result: '1-0', lesson: 'Due alfieri puntati sull’arrocco: valuta il doppio sacrificio',
        intro: 'Lasker, futuro campione del mondo, ha vent’anni. Il suo doppio sacrificio di alfiere in h7 e g7 è diventato uno schema che ogni giocatore d’attacco conosce.',
        moves: '1.f4 d5 2.e3 Nf6 3.b3 e6 4.Bb2 Be7 5.Bd3 b6 6.Nf3 Bb7 7.Nc3 Nbd7 8.O-O O-O 9.Ne2 c5 10.Ng3 Qc7 11.Ne5 Nxe5 12.Bxe5 Qc6 13.Qe2 a6 14.Nh5 Nxh5 15.Bxh7+ Kxh7 16.Qxh5+ Kg8 17.Bxg7 Kxg7 18.Qg4+ Kh7 19.Rf3 e5 20.Rh3+ Qh6 21.Rxh6+ Kxh6 22.Qd7 Bf6 23.Qxb7 Kg7 24.Rf1 Rab8 25.Qd7 Rfd8 26.Qg4+ Kf8 27.fxe5 Bg7 28.e6 Rb7 29.Qg6 f6 30.Rxf6+ Bxf6 31.Qxf6+ Ke8 32.Qh8+ Ke7 33.Qg7+',
        pages: [
          { at: '5w', text: 'I due alfieri bianchi guardano già il lato di re: uno verso h7, l’altro verso g7. È la base di tutto quello che succederà.' },
          { at: '10b', text: 'Un cavallo bianco dopo l’altro si sposta verso il re nero. Il Nero gioca mosse naturali, ma nessun pezzo resta a proteggere l’arrocco.' },
          { at: '14w', text: 'Il cavallo elimina l’unico difensore, il cavallo f6. Se il Nero cambia, la donna bianca potrà arrivare in h5.' },
          { at: '15w', guess: 'Invece di riprendere il cavallo, il Bianco dà scacco.', text: 'Primo sacrificio. Il re deve prendere e la donna entra con scacco, riguadagnando il cavallo.' },
          { at: '17w', guess: 'Il primo alfiere ha aperto h7. E il secondo?', text: 'Secondo sacrificio: sparisce anche il pedone g7. Se il Nero non accetta, il Bianco continua comunque l’attacco contro un re senza ripari.' },
          { at: '19w', text: 'La torre sale in terza traversa per dare scacco in h3. Per evitare il matto il Nero dovrà cedere la donna.' },
          { at: '22w', guess: 'Il materiale è quasi pari. Una mossa di donna attacca due pezzi insieme.', text: 'Il vero punto della combinazione: la donna attacca entrambi gli alfieri e ne guadagna uno. Lasker doveva vederlo fin dal primo sacrificio.' },
          { at: '30w', text: 'La torre si sacrifica in f6 per togliere l’ultima difesa. Con donna e pedone avanzato, il Bianco non ha bisogno d’altro.' },
          { at: '33w', text: 'Il Nero abbandona: perde anche la torre in b7.' },
        ],
      },
      {
        id: 'rubinstein', title: "L'immortale di Rubinstein", white: 'Georg Rotlewi', black: 'Akiba Rubinstein',
        place: 'Łódź', year: 1907, result: '0-1', lesson: 'Le torri sulle colonne aperte decidono',
        intro: 'La posizione è quasi simmetrica, ma il Nero ha perso meno tempo. Rubinstein trasforma pochi tempi di vantaggio in una delle combinazioni più belle di sempre.',
        moves: '1.d4 d5 2.Nf3 e6 3.e3 c5 4.c4 Nc6 5.Nc3 Nf6 6.dxc5 Bxc5 7.a3 a6 8.b4 Bd6 9.Bb2 O-O 10.Qd2 Qe7 11.Bd3 dxc4 12.Bxc4 b5 13.Bd3 Rd8 14.Qe2 Bb7 15.O-O Ne5 16.Nxe5 Bxe5 17.f4 Bc7 18.e4 Rac8 19.e5 Bb6+ 20.Kh1 Ng4 21.Be4 Qh4 22.g3 Rxc3 23.gxh4 Rd2 24.Qxd2 Bxe4+ 25.Qg2 Rh3',
        pages: [
          { at: '10w', text: 'La donna in d2 è una mossa imprecisa: su quella colonna arriverà presto una torre nera e la donna dovrà muoversi ancora.' },
          { at: '14w', text: 'Infatti: donna mossa due volte, alfiere mosso tre volte. Il Nero intanto ha arroccato e ha una torre sulla colonna d.' },
          { at: '18b', text: 'Tutti i pezzi neri sono al loro posto: due torri sulle colonne aperte e due alfieri puntati sul re bianco.' },
          { at: '20b', text: 'Il cavallo salta in g4 e minaccia h2. Se la donna lo prende, il Nero guadagna l’alfiere d3 lungo la colonna.' },
          { at: '22b', guess: 'La donna nera in h4 è attaccata. Rubinstein non la sposta.', text: 'La torre prende in c3 e lascia la donna in presa. Il difensore dell’alfiere e4 è appena scomparso.' },
          { at: '23b', guess: 'Il Nero ha già dato la donna. Ora offre anche una torre.', text: 'Una seconda offerta: la torre attacca la donna, che è l’ultimo pezzo a difendere e4. Qualunque presa apre la grande diagonale verso il re.' },
          { at: '24b', text: 'L’alfiere cattura con scacco. La donna bianca può solo mettersi in mezzo, inchiodata.' },
          { at: '25b', text: 'La torre in h3 minaccia matto in h2. La donna è inchiodata e non può intervenire: il Bianco abbandona.' },
        ],
      },
      {
        id: 'reti', title: 'Undici mosse', white: 'Richard Réti', black: 'Savielly Tartakower',
        place: 'Vienna', year: 1910, result: '1-0', lesson: 'Attento allo scacco doppio quando il re è al centro',
        intro: 'Una partita lampo tra due maestri, finita in undici mosse. Lo stesso schema di matto si ripete ancora oggi nelle partite veloci.',
        moves: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Qd3 e5 6.dxe5 Qa5+ 7.Bd2 Qxe5 8.O-O-O Nxe4 9.Qd8+ Kxd8 10.Bg5+ Kc7 11.Bd8#',
        pages: [
          { at: '5w', text: 'Una Difesa Caro-Kann. La donna in d3 difende il cavallo e lascia libera la colonna per la torre.' },
          { at: '7b', text: 'Il Nero recupera il pedone, ma la donna è fuori mentre gli altri pezzi dormono e il re è ancora in e8.' },
          { at: '8b', text: 'L’arrocco lungo mette una torre sulla colonna d e lascia il cavallo in presa. Il Nero lo prende: è l’errore decisivo.' },
          { at: '9w', guess: 'La mossa più spettacolare possibile, sulla colonna d.', text: 'La donna attira il re in d8, proprio davanti alla torre nascosta dietro l’alfiere.' },
          { at: '10w', text: 'Doppio scacco, di alfiere e di torre. Bloccare o catturare non basta: il re deve muoversi e ha due sole case.' },
          { at: '11w', text: 'Matto in c7. Se il re fosse andato in e8, sarebbe arrivato il matto di torre in d8.' },
        ],
      },
      {
        id: 'passeggiata', title: 'La passeggiata del re', white: 'Edward Lasker', black: 'George Alan Thomas',
        place: 'Londra', year: 1912, result: '1-0', lesson: 'Una serie di scacchi può trascinare il re lontano dai difensori',
        intro: 'Il re nero parte da g8 e arriva fino a g1, nel campo avversario. Edward Lasker, solo omonimo del campione del mondo, chiude la partita con una semplice mossa di re.',
        moves: '1.d4 e6 2.Nf3 f5 3.Nc3 Nf6 4.Bg5 Be7 5.Bxf6 Bxf6 6.e4 fxe4 7.Nxe4 b6 8.Ne5 O-O 9.Bd3 Bb7 10.Qh5 Qe7 11.Qxh7+ Kxh7 12.Nxf6+ Kh6 13.Neg4+ Kg5 14.h4+ Kf4 15.g3+ Kf3 16.Be2+ Kg2 17.Rh2+ Kg1 18.Kd2#',
        pages: [
          { at: '7w', text: 'Il Bianco ha un cavallo forte al centro e pezzi pronti a uscire. Il Nero ha già indebolito il lato di re con la spinta f5.' },
          { at: '10w', text: 'Donna, alfiere e due cavalli puntano sull’arrocco. Il Nero difende h7, ma sottovaluta che cosa può fare il cavallo in e4.' },
          { at: '11w', guess: 'Il cavallo in e4 è pronto a dare un doppio scacco: ma prima serve aprire la strada.', text: 'La donna si sacrifica. Il re è costretto a prendere e finisce sulla diagonale dell’alfiere d3.' },
          { at: '12w', text: 'Doppio scacco: cavallo e alfiere insieme. Il re non può tornare in g8 e deve uscire.' },
          { at: '14w', text: 'Uno scacco dopo l’altro, pedoni compresi. Ogni mossa toglie al re la via del ritorno.' },
          { at: '17w', text: 'Il re nero è arrivato in fondo alla scacchiera. Gli resta una sola casa.' },
          { at: '18w', guess: 'Ci sono due modi di dare matto. Il più famoso muove il re.', text: 'Il re bianco si sposta e scopre lo scacco della torre in a1. Anche l’arrocco lungo avrebbe dato matto.' },
        ],
      },
      {
        id: 'secolo', title: 'La partita del secolo', white: 'Donald Byrne', black: 'Bobby Fischer',
        place: 'New York', year: 1956, result: '0-1', lesson: 'Un re bloccato al centro può valere una donna',
        intro: 'Fischer ha tredici anni e affronta uno dei migliori giocatori americani. Lascia la donna in presa e ottiene in cambio un attacco che nessuno riesce più a fermare.',
        moves: '1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#',
        pages: [
          { at: '4b', text: 'Fischer sceglie un’impostazione moderna: lascia il centro al Bianco per colpirlo più tardi con pezzi e pedoni.' },
          { at: '11w', text: 'Il Bianco ha un bel centro, ma il re è ancora in e1 e l’alfiere f1 non si è mosso. Ha speso tempo muovendo due volte lo stesso alfiere.' },
          { at: '11b', guess: 'Il Nero attacca la donna con un pezzo che sembra regalato.', text: 'Il cavallo va in a4. Se il Bianco lo prende, il Nero cattura in e4 e attacca donna e alfiere insieme.' },
          { at: '13b', text: 'Il pedone centrale cade e la colonna e si apre, con il re bianco proprio lì.' },
          { at: '17b', guess: 'La donna nera è attaccata. Fischer ha un’idea migliore che salvarla.', text: 'L’alfiere va in e6 e la donna resta in presa. È la mossa che ha reso celebre la partita.' },
          { at: '19b', text: 'Comincia il mulinello: il cavallo dà scacco, si sposta scoprendo quello dell’alfiere e raccoglie materiale a ogni giro.' },
          { at: '25b', text: 'Il conto: per la donna il Nero ha una torre, due alfieri e pedoni. E soprattutto i suoi pezzi collaborano, mentre la torre h1 è ancora chiusa.' },
          { at: '30b', text: 'La donna bianca è sola e non trova bersagli. I pezzi neri si difendono a vicenda e avanzano insieme.' },
          { at: '37b', text: 'Il re bianco viene spinto lungo la prima traversa, uno scacco dopo l’altro.' },
          { at: '41b', text: 'Scacco matto. Torre, cavallo e due alfieri hanno lavorato come una squadra, mentre la donna bianca guardava da b8.' },
        ],
      },
    ],
  },
  {
    title: "L'era moderna",
    about: 'Mondiali, computer e una nuova generazione di campioni.',
    games: [
      {
        id: 'applauso', title: "L'applauso di Spassky", white: 'Bobby Fischer', black: 'Boris Spassky',
        place: 'Reykjavík', year: 1972, result: '1-0', lesson: 'Toglili le mosse utili, poi attacca',
        intro: 'Sesta partita del Mondiale. Fischer, che apriva quasi sempre con il pedone di re, sorprende tutti e gioca un Gambetto di donna. Alla fine anche Spassky applaude.',
        moves: '1.c4 e6 2.Nf3 d5 3.d4 Nf6 4.Nc3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 b6 8.cxd5 Nxd5 9.Bxe7 Qxe7 10.Nxd5 exd5 11.Rc1 Be6 12.Qa4 c5 13.Qa3 Rc8 14.Bb5 a6 15.dxc5 bxc5 16.O-O Ra7 17.Be2 Nd7 18.Nd4 Qf8 19.Nxe6 fxe6 20.e4 d4 21.f4 Qe7 22.e5 Rb8 23.Bc4 Kh8 24.Qh3 Nf8 25.b3 a5 26.f5 exf5 27.Rxf5 Nh7 28.Rcf1 Qd8 29.Qg3 Re7 30.h4 Rbb7 31.e6 Rbc7 32.Qe5 Qe8 33.a4 Qd8 34.R1f2 Qe8 35.R2f3 Qd8 36.Bd3 Qe8 37.Qe4 Nf6 38.Rxf6 gxf6 39.Rxf6 Kg8 40.Bc4 Kh8 41.Qf4',
        pages: [
          { at: '7b', text: 'Il Nero sceglie la variante Tartakower, una delle sue armi preferite: Spassky la conosce benissimo.' },
          { at: '13b', text: 'La donna in a3 preme sul pedone c5 e, dietro, sulla donna in e7. Il pedone non può avanzare liberamente.' },
          { at: '18w', guess: 'Il Bianco centralizza un pezzo che non si può catturare.', text: 'Il cavallo salta in d4. Il pedone c5 non può prenderlo, perché è inchiodato davanti alla donna.' },
          { at: '20w', guess: 'Il Nero ha tre pedoni al centro. Come si attacca una struttura così?', text: 'Il pedone colpisce il centro nero. Spassky risponde d4 e concede all’alfiere bianco la casa c4.' },
          { at: '23w', text: 'L’alfiere domina la diagonale e il pedone e5 toglie la casa f6 al cavallo. Il Nero deve solo difendersi.' },
          { at: '27w', text: 'La colonna f si apre. Il Bianco porta le torri una dietro l’altra; quelle nere restano a guardia dei pedoni.' },
          { at: '32w', text: 'La donna al centro controlla quasi tutto. Il pedone in e6 divide in due la posizione nera.' },
          { at: '35w', text: 'Fischer non ha fretta: migliora i pezzi mentre Spassky può soltanto muovere la donna avanti e indietro.' },
          { at: '38w', guess: 'Tutto è pronto sulla colonna f.', text: 'La torre elimina il cavallo, ultimo difensore del re. Il resto è semplice.' },
          { at: '41w', text: 'Il Nero abbandona: la minaccia di entrare con la torre in f8 non ha risposta.' },
        ],
      },
      {
        id: 'deep-blue', title: 'La macchina vince', white: 'Deep Blue', black: 'Garry Kasparov',
        place: 'New York', year: 1997, result: '1-0', lesson: 'In apertura un solo ordine sbagliato può bastare',
        intro: 'Ultima partita della rivincita tra il campione del mondo e il computer IBM. Il punteggio è pari. Kasparov sbaglia l’ordine delle mosse in apertura e perde in diciannove mosse.',
        moves: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nd7 5.Ng5 Ngf6 6.Bd3 e6 7.N1f3 h6 8.Nxe6 Qe7 9.O-O fxe6 10.Bg6+ Kd8 11.Bf4 b5 12.a4 Bb7 13.Re1 Nd5 14.Bg3 Kc8 15.axb5 cxb5 16.Qd3 Bc6 17.Bf5 exf5 18.Rxe7 Bxe7 19.c4',
        pages: [
          { at: '6b', text: 'Una Caro-Kann ben nota. Il cavallo bianco in g5 guarda e6 e f7: il Nero deve stare molto attento a quando lo scaccia.' },
          { at: '7b', text: 'Il pedone va subito in h6. Era consigliata prima un’altra mossa di sviluppo: adesso il sacrificio in e6 funziona.' },
          { at: '8w', guess: 'Il cavallo è attaccato. Un computer non ha paura di sacrificarlo.', text: 'Il cavallo prende in e6. In cambio di un pezzo, il re nero perde l’arrocco e resterà al centro a lungo.' },
          { at: '10b', text: 'Il re è costretto in d8 e blocca i propri pezzi. Per il Bianco ogni mossa di sviluppo diventa una minaccia.' },
          { at: '13w', text: 'La torre occupa la colonna e. Il pedone e6 è debole e la donna nera deve restare a proteggerlo.' },
          { at: '17w', guess: 'Il pedone e6 è inchiodato alla donna.', text: 'L’alfiere si offre in f5. Se il pedone prende, la torre cattura la donna.' },
          { at: '19w', text: 'Il Bianco apre altre linee contro il re. Kasparov abbandona: è la prima volta che un campione del mondo in carica perde un match regolamentare contro un computer.' },
        ],
      },
      {
        id: 'wijk', title: "L'immortale di Kasparov", white: 'Garry Kasparov', black: 'Veselin Topalov',
        place: 'Wijk aan Zee', year: 1999, result: '1-0', lesson: 'Calcola gli scacchi: spesso il re non riesce a tornare indietro',
        intro: 'Kasparov sacrifica due torri e trascina il re nero attraverso tutta la scacchiera. Molti la considerano la sua partita più bella.',
        moves: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 c6 6.f3 b5 7.Nge2 Nbd7 8.Bh6 Bxh6 9.Qxh6 Bb7 10.a3 e5 11.O-O-O Qe7 12.Kb1 a6 13.Nc1 O-O-O 14.Nb3 exd4 15.Rxd4 c5 16.Rd1 Nb6 17.g3 Kb8 18.Na5 Ba8 19.Bh3 d5 20.Qf4+ Ka7 21.Rhe1 d4 22.Nd5 Nbxd5 23.exd5 Qd6 24.Rxd4 cxd4 25.Re7+ Kb6 26.Qxd4+ Kxa5 27.b4+ Ka4 28.Qc3 Qxd5 29.Ra7 Bb7 30.Rxb7 Qc4 31.Qxf6 Kxa3 32.Qxa6+ Kxb4 33.c3+ Kxc3 34.Qa1+ Kd2 35.Qb2+ Kd1 36.Bf1 Rd2 37.Rd7 Rxd7 38.Bxc4 bxc4 39.Qxh8 Rd3 40.Qa8 c3 41.Qa4+ Ke1 42.f4 f5 43.Kc1 Rd2 44.Qa7',
        pages: [
          { at: '9w', text: 'Difesa Pirc. Il Bianco cambia l’alfiere che proteggeva le case scure e tiene la donna in h6, dove rallenta l’arrocco corto.' },
          { at: '13b', text: 'Entrambi arroccano lungo. Il re nero sembra al sicuro, ma i pedoni a6 e b5 hanno lasciato case deboli attorno a lui.' },
          { at: '18w', text: 'Il cavallo entra in a5 e punta l’alfiere b7. Da qui parteciperà all’attacco fino alla fine.' },
          { at: '21w', text: 'Le due torri occupano le colonne centrali. Topalov prova a chiudere il centro con d4.' },
          { at: '24w', guess: 'Il cavallo a5 è vicino al re nero. Una torre può aprire la strada alla donna.', text: 'La torre si sacrifica in d4. Topalov poteva rifiutare; accettando, permette una delle combinazioni più profonde mai giocate.' },
          { at: '25w', guess: 'La donna nera difende e7 e d4 insieme. Troppo lavoro per un pezzo solo.', text: 'La seconda torre entra con scacco. La donna non può prenderla senza lasciare d4 e il re deve uscire allo scoperto.' },
          { at: '27b', text: 'Il re nero è in a4, in mezzo ai pedoni bianchi. Non può più tornare a casa.' },
          { at: '30w', text: 'La torre raccoglie l’alfiere e minaccia sempre il matto sulle colonne laterali.' },
          { at: '36w', guess: 'Una mossa silenziosa di alfiere vince la donna.', text: 'L’alfiere torna in f1. Attacca la donna in c4, che non può prenderlo: seguirebbe Dc2+ e poi matto.' },
          { at: '44w', text: 'La donna bianca resta contro le torri. Il Nero abbandona.' },
        ],
      },
      {
        id: 'gukesh', title: 'Il campione più giovane', white: 'Ding Liren', black: 'Gukesh Dommaraju',
        place: 'Singapore', year: 2024, result: '0-1', lesson: 'In finale, prima di cambiare i pezzi conta i pedoni',
        intro: 'Quattordicesima e ultima partita del Mondiale, punteggio pari. Il finale sembra patta. A diciotto anni Gukesh continua a provarci e diventa il più giovane campione del mondo incontrastato.',
        moves: '1.Nf3 d5 2.g3 c5 3.Bg2 Nc6 4.d4 e6 5.O-O cxd4 6.Nxd4 Nge7 7.c4 Nxd4 8.Qxd4 Nc6 9.Qd1 d4 10.e3 Bc5 11.exd4 Bxd4 12.Nc3 O-O 13.Nb5 Bb6 14.b3 a6 15.Nc3 Bd4 16.Bb2 e5 17.Qd2 Be6 18.Nd5 b5 19.cxb5 axb5 20.Nf4 exf4 21.Bxc6 Bxb2 22.Qxb2 Rb8 23.Rfd1 Qb6 24.Bf3 fxg3 25.hxg3 b4 26.a4 bxa3 27.Rxa3 g6 28.Qd4 Qb5 29.b4 Qxb4 30.Qxb4 Rxb4 31.Ra8 Rxa8 32.Bxa8 g5 33.Bd5 Bf5 34.Rc1 Kg7 35.Rc7 Bg6 36.Rc4 Rb1+ 37.Kg2 Re1 38.Rb4 h5 39.Ra4 Re5 40.Bf3 Kh6 41.Kg1 Re6 42.Rc4 g4 43.Bd5 Rd6 44.Bb7 Kg5 45.f3 f5 46.fxg4 hxg4 47.Rb4 Bf7 48.Kf2 Rd2+ 49.Kg1 Kf6 50.Rb6+ Kg5 51.Rb4 Be6 52.Ra4 Rb2 53.Ba8 Kf6 54.Rf4 Ke5 55.Rf2 Rxf2 56.Kxf2 Bd5 57.Bxd5 Kxd5 58.Ke3 Ke5',
        pages: [
          { at: '9b', text: 'Il Nero guadagna spazio con il pedone d4. Il Bianco dovrà scioglierlo presto per far respirare i pezzi.' },
          { at: '20b', text: 'Ding cerca la semplificazione e lascia entrare i cambi. La patta porterebbe allo spareggio veloce.' },
          { at: '30b', text: 'Si cambiano le donne. Il Nero ha un pedone in più, ma tutti i pedoni sono dallo stesso lato: di solito è patta.' },
          { at: '35b', text: 'Torre e alfiere contro torre e alfiere. Gukesh non rischia nulla e può continuare a cercare un errore.' },
          { at: '45b', text: 'I pedoni neri avanzano insieme al re. Il Bianco deve restare preciso mossa dopo mossa, con poco tempo.' },
          { at: '53w', text: 'L’alfiere bianco finisce nell’angolo a8. Sembra innocuo, ma da lì avrà poche case.' },
          { at: '55w', text: 'Lo sbaglio: Ding offre il cambio delle torri. Una torre attiva avrebbe tenuto la patta.' },
          { at: '56b', guess: 'Il Nero può costringere un secondo cambio. Quale mossa ci riesce?', text: 'L’alfiere va in d5 e l’altro, chiuso in a8, non può evitare il cambio. Resta un finale di soli pedoni, e quello è vinto.' },
          { at: '58b', text: 'Il re nero conquista l’opposizione e il pedone in più passerà. Ding abbandona: il mondo ha un nuovo campione.' },
        ],
      },
    ],
  },
]

export const BOOK_GAMES = CHAPTERS.flatMap((c) => c.games)
export const pageIndex = (at: string) => (parseInt(at) - 1) * 2 + (at.endsWith('w') ? 1 : 2)
