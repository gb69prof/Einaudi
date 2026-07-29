# Einaudi Doc

PWA statica per consultare l’archivio documentale dell’I.I.S.S. “Luigi
Einaudi” di Foggia secondo due percorsi operativi: **docente** e
**coordinatore di classe**.

## Funzioni

- ricerca per titolo, descrizione, argomento e testo interno estratto;
- filtri per ruolo, argomento, validità e priorità;
- schede operative con copia archiviata e collegamento alla fonte ufficiale;
- preferiti salvati sul dispositivo;
- installazione come PWA;
- interfaccia responsive e adatta a iPad;
- consultazione offline dell’app e salvataggio selettivo dei documenti.

## Avvio locale

La PWA richiede un server HTTP, perché carica l’indice JSON e registra un
service worker.

```bash
python3 -m http.server 8080
```

Poi aprire `http://localhost:8080`.

## Aggiornare l’indice

Il file `build-index.mjs` genera `data/documents.json` a partire dai metadati
e dai testi estratti presenti nel workspace di preparazione. Non viene
eseguito da GitHub Pages.

## Pubblicazione

Il repository contiene una pipeline GitHub Pages in
`.github/workflows/deploy-pages.yml`. Dopo l’integrazione sul ramo `main`,
la PWA viene pubblicata tramite GitHub Actions, se Pages è abilitato nelle
impostazioni del repository.

## Nota sulle fonti

Questa è una raccolta operativa non ufficiale. Prima di applicare una
procedura, verificare sempre la presenza di circolari più recenti e l’area
riservata del registro elettronico. Le schede evidenziano i documenti con
vigenza da verificare.
