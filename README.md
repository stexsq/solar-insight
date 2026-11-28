# Solar Insight — prototipo 0.1

Componente sperimentale per Home Assistant: configurazione dei sensori da interfaccia, misure normalizzate e pannello locale con flussi e confronto di due giorni. Nome provvisorio.

**Non è ancora una release commerciale, né un'integrazione ufficiale Huawei o Home Assistant.** Il 22 novembre 2026 è stato installato e sottoposto a un primo collaudo funzionale su Home Assistant 2026.11.2: sensori, pannello, confronto giorni e salvataggio Opzioni funzionanti. La compatibilità resta da verificare su altri impianti; i controlli periodici non equivalgono a monitoraggio continuo.

## Cosa contiene

- Configurazione guidata dei sensori esistenti; modificabili tramite Opzioni.
- Conversione W/kW e convenzioni di segno esplicite per rete e batteria.
- Calcolo del consumo casa dall'uscita AC dell'inverter e dal contatore rete, quando non esiste già il sensore casa.
- Pannello dedicato nella barra laterale, distinto per ciascun impianto.
- Grafico con confronto di giorni e avviso per produzione notturna sospetta.
- Nessuna connessione Modbus aggiuntiva, nessun servizio cloud, nessun comando agli apparecchi.

## Prerequisiti e limiti

### Indirizzo di rete stabile

**Prima di configurare la lettura locale, assegna un IP stabile e riservato a inverter o dongle.**

Per la lettura locale, inverter o dongle devono avere un indirizzo IP stabile e riservato. Preferisci DHCP sul dispositivo e una prenotazione nel router associata al suo MAC, usando lo stesso IP nella sorgente Huawei/Modbus di HA. Se imposti un IP statico sul dispositivo, escludilo dal pool DHCP o riservalo nel router per evitare conflitti. Solar Insight usa i sensori esistenti e non aggiorna automaticamente l’indirizzo della sorgente quando cambia.

Una prenotazione DHCP evita cambi di indirizzo, ma non risolve interruzioni Wi-Fi o perdita di alimentazione. Dopo riavvii di router e dispositivo, verifica che le letture continuino ad aggiornarsi.

### Sensori e misure

Huawei Solar o un'altra configurazione locale deve già fornire i dati. Occorrono potenza FV e potenza rete, più consumo casa oppure potenza AC inverter. Per ricavare casa, il contatore deve misurare l'intero punto di scambio e l'inverter deve essere l'unico generatore AC considerato: più inverter o generatori richiedono sensori aggregati adeguati.

Per rete: positivo immissione oppure positivo prelievo. Per batteria: positivo carica oppure positivo scarica. Confermare i segni con una situazione nota; il software non può dedurli con certezza dai soli numeri.

I sensori normalizzati iniziano il proprio storico all'installazione. Il confronto può riusare lo storico esistente quando è stato indicato direttamente un sensore casa. I contatori energia sono facoltativi e devono essere già presenti: il prototipo non li genera, non importa lo storico FusionSolar e non modifica la plancia Energia.

Non include il rendering della casa utilizzato nella plancia personale: origine e diritti d'uso delle immagini devono essere verificati prima della distribuzione. Il pannello del prototipo usa un disegno SVG originale.

## Installazione di collaudo

1. Fare un backup di HA e usare prima un'istanza di prova.
2. Copiare `custom_components/solar_insight` nella cartella `custom_components` di HA.
3. Riavviare HA.
4. Impostazioni → Dispositivi e servizi → Aggiungi integrazione → Solar Insight.
5. Dare un nome all'impianto e selezionare i sensori con le relative convenzioni di segno.
6. Aprire il nuovo pannello nella barra laterale.

Disinstallazione: rimuovere la voce da Dispositivi e servizi, poi la cartella del componente e riavviare. Il pannello e le entità vengono scaricati; le altre integrazioni e plance non sono modificate.

## Sviluppi e verifiche ancora aperti

- Collaudo reale dei flussi di configurazione, opzioni, riavvio, rinomina entità, disinstallazione e utenti non amministratori.
- Collaudo su più impianti, firmware, assenza batteria, indisponibilità contatore, segni opposti, unità diverse e più installazioni.
- Completare validazione HACS/hassfest e collaudo su una seconda installazione indipendente.
- Riconoscimento assistito dei sensori Huawei, gestione aggregazioni, diagnostica dati fermi e riepiloghi energetici di periodo.
- Miglioramento della documentazione, degli aggiornamenti e del supporto; licenza MIT e icona originale incluse.
- L'AI resta fuori da questa versione.

## Controlli locali

`node --test tests/frontend.test.cjs`

`python -m unittest discover -s tests -p "test_*.py"`

`python -m compileall custom_components`

I test coprono la logica numerica e il confronto; non dichiarano compatibilità runtime con HA.

## Installazione tramite HACS (repository personalizzato)

Versione alpha: prima usare un ambiente di prova. Home Assistant minimo dichiarato: 2026.11.2, unica versione finora collaudata.

1. In HACS aprire il menu e scegliere Repository personalizzati.
2. Inserire `https://github.com/stexsq/solar-insight`, categoria Integrazione.
3. Scaricare Solar Insight, riavviare HA e seguire la configurazione descritta sopra.

Il repository personalizzato non implica inclusione o approvazione nel catalogo HACS. La validazione HACS/hassfest resta da completare.

## Licenza e assistenza

Codice distribuito con licenza MIT, anche per uso commerciale. Segnalare problemi nelle [Issues](https://github.com/stexsq/solar-insight/issues), indicando versione HA, unità e comportamento osservato, senza password, token o dati personali. Non sono previsti abbonamenti o servizi cloud obbligatori in questa versione.
