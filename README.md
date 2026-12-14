# Mostra Virtuale 3D – Bertrand Russell (1872–1970)

Documentazione completa del progetto: architettura, pubblicazione su GitHub Pages, gestione dei contenuti senza codice (opere, immagini e video), limiti noti e checklist di collaudo su iPad.

---

## 1. Scelte tecniche in sintesi

- **Motore 3D (Three.js r160 via CDN fissato jsDelivr, ES Module nativo)**: sito 100% statico senza backend, database o passaggi di compilazione. Usa `<script type="module">` nativo (supportato da Safari/iPadOS 13+ senza `importmap`).
- **Navigazione desktop e multi-touch iPadOS**: su computer tastiera (`WASD`/frecce) + trascinamento mouse; su iPad/smartphone joystick virtuale in basso a sinistra + trascinamento con un altro dito sullo schermo (gestiti con identificativi separati per muoversi e guardarsi intorno contemporaneamente), senza Pointer Lock né giroscopio. Il tocco di un quadro è distinto dal trascinamento misurando spostamento e durata.
- **Compatibilità Safari/iPadOS e resa cromatica**: nessun SVG usato come texture WebGL (pavimento, targhette, insegne e segnaposto dei quadri sono disegnati via HTML5 `<canvas>`). Le tele usano `MeshBasicMaterial` in spazio colore `sRGB` per non "bruciare" i colori; il pixel ratio è limitato su dispositivi touch per mantenere fluidità su iPad meno recenti.
- **Video on-demand e conformi ad Apple**: i video vengono caricati solo all'apertura del pannello dell'opera e distrutti alla chiusura (interrompendo subito audio e video). Supporta sia embed **YouTube/Vimeo** sia file **MP4 locali** con `playsinline` e `controls`, senza autoplay.
- **Gestione contenuti senza codice**: un unico file `contenuti.json` letto all'avvio. Le sale si allungano automaticamente aggiungendo opere e creano archi divisori con insegna quando cambia il campo `sala`. È inclusa la pagina visuale `editor.html` per creare/modificare `contenuti.json` senza scrivere JSON a mano.

---

## 2. Struttura delle cartelle e dei file

```text
mostra-russell/
├── index.html          # Pagina principale della mostra 3D
├── style.css           # Stili grafici, pannello opere e controlli touch
├── app.js              # Motore 3D, galleria dinamica, comandi e gestione video
├── contenuti.json      # Elenco delle opere (l'unico file da modificare)
├── editor.html         # Modulo visuale per gestire contenuti.json senza scrivere codice
├── README.md           # Questa guida e documentazione completa
├── immagini/           # Cartella dove caricare le immagini delle opere (JPG o PNG)
│   └── .gitkeep        # Segnaposto per mantenere la cartella vuota su GitHub
└── video/              # Cartella dove caricare eventuali file video MP4
    └── .gitkeep        # Segnaposto per mantenere la cartella vuota su GitHub
```

---

## 3. Come pubblicare la mostra su GitHub Pages

1. Estrai il contenuto dell'archivio ZIP sul tuo computer.
2. Accedi a GitHub e crea un nuovo repository **pubblico** (es. `mostra-russell`).
3. Clicca su **Add file → Upload files** e trascina all'interno del repository tutti i file e le cartelle contenuti dentro `mostra-russell/` (`index.html`, `style.css`, `app.js`, `contenuti.json`, `editor.html`, `README.md`, `immagini/`, `video/`).
4. Clicca **Commit changes** per salvare.
5. Vai su **Settings → Pages** nel menu del repository.
6. Alla voce **Build and deployment → Branch**, seleziona `main` e la cartella `/ (root)`, poi clicca **Save**.
7. Attendi 1–2 minuti: la mostra sarà online all'indirizzo:
   `https://TUO-UTENTE.github.io/mostra-russell/`

---

## 4. Come gestire i contenuti senza toccare il codice

### Metodo consigliato: usare la pagina `editor.html`

Per aggiungere, modificare, riordinare o rimuovere opere senza rischiare errori di sintassi nel JSON:

1. Apri nel browser l'indirizzo:
   `https://TUO-UTENTE.github.io/mostra-russell/editor.html`
   *(L'editor carica automaticamente le opere attualmente presenti in `contenuti.json`. Se lo apri dal computer senza server, clicca **Importa contenuti.json** e seleziona il file).*
2. Compila il modulo a sinistra per **aggiungere** una nuova opera, oppure clicca **Modifica**, **↑ / ↓** o **Elimina** sulle opere nell'elenco a destra.
3. Quando hai finito, clicca **Copia JSON negli appunti** (oppure **Scarica contenuti.json**).
4. Vai su GitHub nel tuo repository, apri il file `contenuti.json`, clicca sull'icona della **matita (Edit this file)**, cancella il contenuto precedente, incolla il nuovo JSON e clicca **Commit changes**.
5. Attendi circa 1 minuto e ricarica la pagina della mostra: le pareti, le cornici e le eventuali nuove sale si adatteranno automaticamente.

---

## 5. Guida pratica con esempi

### A. Aggiungere, modificare o rimuovere un'opera manualmente in `contenuti.json`

Ogni opera è un blocco racchiuso tra `{` e `}`. I blocchi sono separati da una virgola `,` (l'ultimo blocco della lista non ha la virgola finale).

- **Aggiungere un'opera**: incolla un nuovo blocco in coda alla lista `"opere"` (mettendo una virgola dopo il blocco precedente). Se lasci lo stesso nome nel campo `"sala"`, la sala attuale si allunga; se inserisci un nuovo nome di `"sala"` (es. `"Sala 3 – Gli ultimi anni"`), viene creato automaticamente un arco divisorio con insegna.
- **Modificare un'opera**: cambia solo il testo racchiuso tra virgolette `"..."` nei campi `titolo`, `anno`, `sala`, `testo`, `immagine` o `video`.
- **Rimuovere un'opera**: elimina l'intero blocco dalla sua `{` di apertura fino alla `}` di chiusura (e la virgola associata).

**Esempio di opera completa (con immagine locale e video YouTube):**

```json
{
  "titolo": "La campagna per il disarmo nucleare",
  "anno": "1958",
  "sala": "Sala 2 – Impegno Civile e Pace",
  "testo": "Nel 1958 Bertrand Russell diventa il primo presidente della Campaign for Nuclear Disarmament (CND). Attraverso discorsi pubblici, saggi e manifestazioni pacifiche, richiama l'attenzione mondiale sui rischi della Guerra Fredda.",
  "immagine": "disarmo-1958.jpg",
  "video": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
}
```

### B. Caricare nuove immagini (formati e dimensioni consigliate)

1. **Formato consigliato**:
   - **JPG** per fotografie, ritratti, dipinti e documenti scansionati.
   - **PNG** solo per grafiche o schemi con testo molto nitido.
   - **Evita SVG e TIFF**: Safari su iPadOS spesso non carica gli SVG come texture WebGL.
2. **Dimensioni consigliate**:
   - Lato lungo tra **1000 px e 1600 px**.
   - Peso ideale sotto i **300–500 KB** per file. Immagini troppo pesanti (es. 4000×3000 px da 5 MB) rallentano gli iPad meno recenti senza aumentare la nitidezza in 3D.
3. **Regole sui nomi dei file**:
   - Usa solo lettere minuscole, numeri e trattini, senza spazi né lettere accentate (es. `nascita-galles.jpg`, non `Nascita in Gallès 1.JPG`). GitHub Pages distingue tra maiuscole e minuscole.
4. **Caricamento**:
   - Carica il file nella cartella `immagini/` del repository GitHub (**Add file → Upload files**).
   - Inserisci il nome esatto del file nel campo `"immagine"` (es. `"nascita-galles.jpg"`). Se il campo viene lasciato vuoto (`""`) o il file non viene trovato, la mostra genera automaticamente un quadro segnaposto con titolo e anno.
   - La cornice 3D si adatta automaticamente sia a immagini orizzontali sia verticali.

### C. Aggiungere un video (YouTube/Vimeo oppure file MP4 locale)

#### Quale modalità conviene scegliere?
La scelta consigliata nella maggior parte dei casi è **YouTube (anche come video "Non in elenco") o Vimeo**:
- Non consuma spazio del repository GitHub e non ha limiti di dimensione file.
- Adatta automaticamente la qualità del video alla velocità di connessione del visitatore.
- È pienamente compatibile con Safari su iPadOS e iOS.

Usa il **file MP4 caricato nella cartella `video/`** solo per clip brevi (sotto i 15–20 MB) oppure quando la mostra deve funzionare in scuole o reti aziendali dove YouTube è bloccato.

#### Cosa scrivere nel campo `"video"`

| Modalità | Valore da inserire nel campo `"video"` |
| :--- | :--- |
| **YouTube** (link standard, breve o Shorts) | `"https://www.youtube.com/watch?v=ID_VIDEO"` oppure `"https://youtu.be/ID_VIDEO"` |
| **Vimeo** | `"https://vimeo.com/123456789"` |
| **File MP4 locale** (caricato in `video/`) | `"intervista-russell.mp4"` |
| **Nessun video** | `""` |

#### Limiti di dimensione dei file su GitHub

- **Caricamento dal browser su GitHub**: massimo **25 MB per singolo file**.
- **Caricamento via Git / GitHub Desktop**: avviso sopra i **50 MB**, blocco assoluto sopra i **100 MB per singolo file**.
- **Limite consigliato dell'intero sito GitHub Pages**: massimo **1 GB** complessivo.

#### Come comprimere un video MP4 per Safari/iPad (con HandBrake, gratuito)

1. Scarica e apri **HandBrake** (disponibile gratis per Mac, Windows e Linux) e carica il tuo video.
2. Scegli il preset **General → Fast 720p30** (risoluzione 1280×720, nitida dentro un pannello su iPad e leggera).
3. Scheda **Summary**: seleziona formato **MP4** e attiva la casella **"Web Optimized"** (fondamentale affinché Safari avvii subito il video senza scaricarlo tutto prima).
4. Scheda **Video**: Video Encoder **H.264 (x264)**, Constant Quality **RF 24–26** (valori più alti riducono ulteriormente il peso del file).
5. Scheda **Audio**: Codec **AAC**, Bitrate **128 kbps**.
6. Avvia la conversione e verifica che il file risultante pesi meno di **15–20 MB**, quindi caricalo nella cartella `video/` su GitHub.

---

## 6. Limiti noti e checklist di collaudo su iPad

### Limiti noti

- **Apertura locale diretta (`file://`)**: aprendo `index.html` con doppio clic dal computer, i browser bloccano per sicurezza la lettura di `contenuti.json`. La mostra va sempre aperta su **GitHub Pages** oppure tramite un server locale (es. *Live Server* in VS Code o `python3 -m http.server`).
- **Dipendenza da internet**: Three.js viene caricato dal CDN jsDelivr (versione fissata `0.160.0`) e i video YouTube/Vimeo richiedono rete. Per rendere la mostra indipendente dal CDN in futuro, basta scaricare `three.module.js` nella cartella del progetto e modificare la riga 1 di `app.js` in `import * as THREE from './three.module.js';`.
- **Molte opere su iPad datati**: fino a circa 25–30 quadri con immagini ottimizzate (< 400 KB) le prestazioni restano fluide anche su iPad di diversi anni fa. Oltre 40–50 immagini ad altissima risoluzione, la memoria video di Safari su dispositivi vecchi può saturarsi.
- **Tempo di aggiornamento di GitHub Pages**: dopo ogni modifica su GitHub, possono servire 1–2 minuti prima che i cambiamenti siano visibili online (eventualmente ricarica la pagina).

### Checklist di controllo su iPad (video compresi)

1. **Avvio e schermata iniziale**: apri il link di GitHub Pages su **Safari su iPad** (sia in verticale sia in orizzontale). Controlla che la schermata di caricamento scompaia, che si apra il riquadro con i comandi in italiano e che, toccando *Inizia la visita*, compaiano la galleria luminosa e il joystick in basso a sinistra.
2. **Movimento e multi-touch**:
   - Usa il pollice sinistro sul joystick per camminare avanti, indietro e di lato; verifica di non poter attraversare pareti o pilastri dell'arco tra Sala 1 e Sala 2.
   - Con il dito destro trascina sullo schermo per guardarti intorno, anche **mentre** cammini con il joystick.
   - Ruota l'iPad tra verticale e orizzontale verificando che la scena e i pulsanti si adattino bene.
3. **Distinzione tra tocco e trascinamento**:
   - Appoggia il dito sopra un quadro e trascina per guardarti intorno: il pannello dell'opera **non** deve aprirsi.
   - Tocca brevemente lo stesso quadro (o la sua targhetta): il pannello deve aprirsi.
4. **Leggibilità e chiusura del pannello**: verifica che testo e immagine siano nitidi e scorrevoli su schermo piccolo e che il pulsante **✕ Chiudi** rimanga sempre ben visibile in alto a destra.
5. **Collaudo video (YouTube/Vimeo e MP4)**:
   - Inserisci temporaneamente un link YouTube in un'opera e un breve file MP4 (H.264/AAC, *Web Optimized*) in un'altra.
   - Apri ciascun pannello: il video **non** deve avviarsi automaticamente, deve mostrare i controlli del lettore e, dopo il tuo tocco su Play, deve riprodursi **dentro il pannello** (modalità inline) senza forzare lo schermo intero.
   - Mentre il video è in riproduzione, tocca **✕ Chiudi**: audio e video devono fermarsi immediatamente senza continuare in sottofondo.
