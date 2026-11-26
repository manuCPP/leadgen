# CasaScout — ricerca Immobiliare.it

Interfaccia Node.js per interrogare l’Actor Apify `topapi/immobiliare-scraper` e consultare i risultati per scheda.

## Avvio

1. Aggiungi al file `.env` una riga `APIFY_API_TOKEN=...` usando il token personale Apify. La chiave resta sul server e non viene inviata al browser. L’app non usa `ANAKIN_API_KEY` come token Apify.
2. Da questa cartella esegui `npm start`.
3. Apri `http://localhost:3000`.

Usa Node.js 18 o successivo; non servono dipendenze npm.

La ricerca iniziale è impostata su vendita a Scandiano (Reggio Emilia) da privati. Il campo Agenzia mostra “Privato”; l’app marca con lo stesso valore ogni annuncio con `isPrivateSeller` e senza agenzia. Se la località contiene Scandiano, i risultati sono ulteriormente limitati al comune di Scandiano nella provincia di Reggio Emilia.

L’interfaccia espone filtri base e avanzati dello scraper; i campi non compilati non vengono inviati. I dettagli e i profili agenzia sono opzioni API. Il server restituisce gli annunci trovati direttamente in risposta sincrona; ricerche molto lunghe possono superare il limite HTTP di Apify.
