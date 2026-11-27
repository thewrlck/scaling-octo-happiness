# Sats Agency — Brand guidelines

Versione 0.2 — documento di lavoro

## 1. Fondamenta del brand

### Scopo

Sats Agency mette in contatto community Bitcoin-only e sponsor attraverso
un'infrastruttura Nostr-native. Rende le community comprensibili ai brand e
aiuta i brand a costruire collaborazioni credibili nell'ecosistema Bitcoin.

### Promessa

**Trasformare il valore delle community Bitcoin in collaborazioni trasparenti,
misurabili e rispettose della loro indipendenza.**

### Attributi

Il brand deve essere:

- **credibile**, mai improvvisato;
- **sovrano**, ma non ideologico;
- **tecnico**, senza essere criptico;
- **selettivo**, non elitario;
- **umano**, non corporate;
- **misurabile**, senza ridurre una community ai soli numeri.

### Principio guida

> Amplificare le connessioni, senza controllarle.

## 2. Identità visiva

### Idea del marchio

Il simbolo è formato da cinque cerchi concentrici:

- il centro rappresenta una community e la sua identità;
- gli anelli rappresentano reach, fiducia e propagazione;
- la forma aperta e non direzionale suggerisce una rete senza gerarchie;
- l'alternanza tra arancio e viola unisce visivamente Bitcoin e Nostr.

Il wordmark è composto in minuscolo e senza spazi: **satsagency**.

- **sats** è arancio Bitcoin;
- **agency** è viola Nostr;
- il simbolo è l'elemento distintivo;
- il wordmark deve restare semplice e leggibile.

### Logo principale

Il file master è [`logo.svg`](./logo.svg). Ha fondo trasparente e non contiene
ombre, gradienti o effetti raster.

### Area di rispetto

Definiamo **x** come il diametro del cerchio centrale.

- lasciare almeno `1x` su ogni lato del logo;
- non avvicinare testo, bordi o altri marchi oltre quest'area;
- in composizioni affollate preferire `2x`.

### Dimensioni minime

- logo completo digitale: larghezza minima `140 px`;
- simbolo isolato digitale: larghezza minima `24 px`;
- stampa: larghezza minima logo completo `35 mm`;
- sotto i `24 px`, usare una versione favicon semplificata da realizzare.

### Usi consentiti

- logo completo nella navigazione, nei documenti e nelle partnership;
- simbolo isolato per favicon, avatar Nostr e icona applicazione;
- applicazione su fondo chiaro, scuro o fotografico uniforme;
- versione monocromatica solo quando il colore non è disponibile.

### Usi da evitare

- non modificare la distanza o il numero dei cerchi;
- non ruotare, inclinare o deformare il simbolo;
- non scambiare i colori di `sats` e `agency`;
- non aggiungere bagliori, ombre o gradienti;
- non racchiudere il logo in un box non previsto;
- non usare il simbolo come bersaglio, radar o decorazione ripetuta.

## 3. Colore

### Palette primaria

| Token | Nome | Hex | Ruolo |
| --- | --- | --- | --- |
| `orange-500` | Bitcoin Orange | `#F7931A` | Azione primaria, Bitcoin, dati chiave |
| `violet-500` | Nostr Violet | `#7C5CFC` | Identità, connessioni, azioni secondarie |
| `ink-950` | Obsidian | `#0B0B0F` | Testo forte e superfici scure |
| `paper-50` | Warm Paper | `#FAF8F3` | Sfondo chiaro principale |

### Palette di supporto

| Token | Hex | Ruolo |
| --- | --- | --- |
| `ink-900` | `#15151C` | Card scure |
| `ink-700` | `#3F3E47` | Testo secondario su chiaro |
| `ink-500` | `#71707B` | Metadati e placeholder |
| `paper-100` | `#F2EFE8` | Superfici secondarie |
| `paper-200` | `#E5E0D6` | Bordi su chiaro |
| `white` | `#FFFFFF` | Testo su superfici scure |
| `success` | `#25855A` | Conferme e stati verificati |
| `warning` | `#B76A00` | Attenzione e stati in revisione |
| `danger` | `#C63D4A` | Errori e azioni distruttive |

### Gerarchia d'uso

- privilegiare superfici neutre: i colori del brand devono guidare, non
  riempire tutta l'interfaccia;
- usare l'arancio per una sola azione primaria per schermata;
- usare il viola per selezioni, connessioni Nostr e azioni secondarie;
- non usare arancio e viola come colori di stato;
- per testi lunghi usare Obsidian su Warm Paper o bianco su Obsidian;
- verificare almeno il contrasto WCAG AA.

Rapporto visivo consigliato:

```text
80% neutri · 12% viola · 8% arancio
```

## 4. Tipografia

### Famiglia

Usare **Inter** per interfaccia, contenuti e comunicazione. Preferire file
variabili self-hosted per non dipendere da servizi esterni.

Fallback:

```css
font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif;
```

### Pesi

- `400` per testo e descrizioni;
- `500` per controlli e metadati;
- `600` per titoli, pulsanti e numeri;
- `700` solo per headline brevi.

### Scala digitale

| Stile | Dimensione / interlinea | Uso |
| --- | --- | --- |
| Display | `64 / 68` | Hero desktop |
| H1 | `48 / 52` | Titolo pagina |
| H2 | `36 / 42` | Sezione principale |
| H3 | `24 / 30` | Card e sottosezioni |
| Body large | `18 / 28` | Introduzioni |
| Body | `16 / 24` | Testo standard |
| Small | `14 / 20` | Metadati e form |
| Micro | `12 / 16` | Label tecniche |

Su mobile, Display e H1 scendono rispettivamente a `44 / 48` e `36 / 40`.

### Regole

- usare il sentence case: “Crea una campagna”, non “Crea Una Campagna”;
- evitare tutto maiuscolo, salvo label molto brevi;
- allineare numeri e percentuali con cifre tabulari quando disponibili;
- limitare i paragrafi a circa 70 caratteri per riga;
- non usare monospace come carattere decorativo: riservarlo a `npub`, eventi e
  dati tecnici.

## 5. Layout e interfaccia

### Griglia

- griglia base: `8 px`;
- spaziature ammesse: `4, 8, 12, 16, 24, 32, 48, 64, 96`;
- contenitore desktop massimo: `1200 px`;
- margine pagina: `24 px` mobile, `48 px` desktop;
- card con raggio moderato, tra `12` e `16 px`.

### Principi UI

1. **Il contenuto prima della cornice.** Evitare pannelli annidati inutili.
2. **Una decisione primaria per schermata.** Le CTA non devono competere.
3. **Mostrare la provenienza dei dati.** Reach, data di aggiornamento e autore
   devono essere distinguibili.
4. **Rendere visibile Nostr senza imporlo.** Firma, relay e identificatori sono
   accessibili, ma non dominano l'esperienza.
5. **Confermare le azioni irreversibili.** Pubblicazione e firma devono avere
   anteprima e stato di consegna ai relay.

### Componenti

- pulsante primario: arancio, testo Obsidian;
- pulsante secondario: viola o neutro con bordo;
- link: viola, sottolineato al passaggio o sempre nei testi lunghi;
- badge “Verificata”: verde, mai arancio o viola;
- card community: immagine, nome, località, canali e reach; evitare punteggi
  proprietari opachi;
- percentuali di allocazione: visualizzare sempre valore numerico e totale.

### Cerchi come elemento grafico

I cerchi possono diventare un linguaggio secondario per:

- visualizzare la reach;
- indicare propagazione o connessioni;
- introdurre una sezione;
- animare uno stato di attesa.

Non devono diventare texture decorative ripetute né compromettere la
leggibilità.

## 6. Iconografia e immagini

### Icone

- stile lineare, spessore coerente tra `1.5` e `2 px`;
- estremità leggermente arrotondate;
- dimensioni standard `16`, `20` e `24 px`;
- evitare icone 3D, emoji come controlli e metafore finanziarie generiche.

### Fotografia

Mostrare community reali:

- persone, eventi, meetup, workshop e luoghi;
- momenti di partecipazione, non pose aziendali;
- luce naturale e colori realistici;
- contesto locale e diversità geografica.

Evitare:

- monete Bitcoin 3D;
- trader davanti ai grafici;
- razzi, Lamborghini e skyline futuristici;
- immagini stock di strette di mano;
- estetica hacker o cyberpunk.

### Media generati dalle community

- preservare il rapporto originale quando possibile;
- dichiarare contenuti sponsorizzati o modificati;
- mostrare fallback coerenti quando un'immagine non è disponibile;
- non applicare filtri cromatici automatici ai loghi delle community.

## 7. Movimento

- durata standard: `160–240 ms`;
- curve semplici, senza rimbalzi gratuiti;
- usare l'animazione per spiegare stato e relazione;
- i cerchi possono espandersi delicatamente durante connessione o
  pubblicazione;
- rispettare `prefers-reduced-motion`;
- evitare animazioni infinite fuori dagli stati di caricamento.

## 8. Voce e linguaggio

### Tono

La voce è diretta, competente e trasparente. Spiega la tecnologia quando serve,
ma parla prima del valore per le persone.

| Siamo | Non siamo |
| --- | --- |
| Bitcoin-first | Speculativi |
| Competenti | Accademici |
| Selettivi | Esclusivi |
| Trasparenti | Promozionali |
| Ottimisti | Iperbolici |

### Regole editoriali

- usare frasi brevi e verbi attivi;
- chiamare le cose con il loro nome: community, sponsor, campagna, reach;
- spiegare “remote signer” al primo utilizzo;
- scrivere `Nostr`, `Bitcoin`, `Lightning` e `Sats Agency`;
- usare `satsagency` solo per il wordmark o gli handle;
- evitare “rivoluzionario”, “garantito”, “to the moon” e superlativi non
  dimostrabili;
- non promettere risultati economici;
- distinguere sempre reach dichiarata, verificata e stimata.

### Esempi

| Evitare | Preferire |
| --- | --- |
| “Accedi al futuro decentralizzato” | “Collega la tua identità Nostr” |
| “Massimizza subito il ROI” | “Costruisci una campagna con le community giuste” |
| “La migliore community Bitcoin” | “Community verificata da Sats Agency” |
| “Transazione completata” | “Profilo pubblicato su 3 relay” |
| “Errore” | “Non siamo riusciti a contattare il signer” |

### CTA principali

- `Esplora le community`
- `Crea il profilo`
- `Collega Nostr`
- `Crea una campagna`
- `Invia a Sats Agency`
- `Firma e pubblica`

## 9. Fiducia e trasparenza

Ogni esperienza deve rendere chiaro:

- chi ha firmato un'informazione;
- quando è stata aggiornata;
- se una metrica è dichiarata o verificata;
- quali dati saranno pubblici;
- cosa verrà cifrato;
- su quali relay è avvenuta la pubblicazione;
- quando Sats Agency interviene come intermediario.

La complessità tecnica non deve essere nascosta quando incide sulle decisioni
dell'utente, ma presentata in modo progressivo.

## 10. Accessibilità

- contrasto minimo WCAG AA;
- focus da tastiera sempre visibile;
- target interattivi di almeno `44 × 44 px`;
- nessuna informazione comunicata solo dal colore;
- testo alternativo per immagini informative;
- label esplicite per tutti i campi;
- errori descrittivi e associati al campo corretto;
- supporto a zoom, reader mode e movimento ridotto.

## 11. Checklist

Prima di pubblicare un nuovo elemento verificare:

- [ ] il logo mantiene area di rispetto e proporzioni;
- [ ] arancio e viola hanno ruoli distinti;
- [ ] il contrasto è sufficiente;
- [ ] esiste una sola azione primaria;
- [ ] il linguaggio è comprensibile senza conoscere Nostr;
- [ ] metriche, firme e stati hanno una provenienza chiara;
- [ ] mobile, tastiera e movimento ridotto sono supportati;
- [ ] l'esperienza rafforza fiducia e autonomia.
