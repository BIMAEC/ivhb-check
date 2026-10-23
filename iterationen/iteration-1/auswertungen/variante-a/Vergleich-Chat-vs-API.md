# Vergleich: Atlas-Chat vs. Atlas-IVHB-API

Gleiche 10 existierenden Adressen, je 10 Abfragen, gleiche Referenz und gleiche Auswertung. **Chat**: «Direkt als JSON-LD»-Prompt der App in einem frischen Atlas-Chat. **API**: `POST /api/v1/ivhb/bauvorschriften` über die Relay-Route der App (sequenziell, Pausen, Backoff).

## Gesamt

| Kennzahl | Chat | API |
|---|---|---|
| Adresse aufgelöst (Fläche vorhanden) | 92/100 (92 %) | 91/100 (91 %) |
| Antwort mit JSON | 99/100 | 91/100 |
| Inhaltlich = Referenz (5 Grössen + Fläche) | 88/100 (88 %) | 89/100 (89 %) |
| … nur Aufrufe mit aufgelöster Adresse | 88/92 (96 %) | 89/91 (98 %) |
| Aufgelöste Läufe mit fehlendem geforderten Shape | 3 | 2 |
| Aufgelöste Läufe mit falschem/übernommenem Wert | 1 | 0 |
| Kellergeschoss-Flag: true / false (aufgelöste Läufe) | 55 / 37 | 60 / 31 |
| Median Antwortzeit | 25 s | 12 s |

## Je Adresse

| # | Adresse | aufgelöst Chat | aufgelöst API | = Referenz Chat | = Referenz API | Varianten Chat (ohne Keller / mit) | Varianten API (ohne Keller / mit) | Keller true Chat | Keller true API |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Meilen | 10/10 | 10/10 | 7/10 | 9/10 | 2 / 4 | 2 / 3 | 4/10 | 4/10 |
| 2 | Egg W40 | 3/10 | 1/10 | 3/10 | 1/10 | 2 / 4 | 1 / 1 | 1/3 | 0/1 |
| 3 | Hinwil Z/3.5 | 10/10 | 10/10 | 10/10 | 10/10 | 1 / 2 | 1 / 2 | 4/10 | 3/10 |
| 4 | Russikon W2 | 10/10 | 10/10 | 10/10 | 10/10 | 1 / 2 | 1 / 2 | 3/10 | 5/10 |
| 5 | Wiesendangen W2/2.4 | 10/10 | 10/10 | 10/10 | 10/10 | 1 / 1 | 1 / 1 | 10/10 | 10/10 |
| 6 | Elsau W2A | 10/10 | 10/10 | 10/10 | 10/10 | 1 / 2 | 1 / 2 | 1/10 | 8/10 |
| 7 | Russikon K1 | 10/10 | 10/10 | 9/10 | 10/10 | 3 / 4 | 2 / 3 | 8/10 | 6/10 |
| 8 | Weisslingen Z4.0 | 9/10 | 10/10 | 9/10 | 10/10 | 1 / 2 | 1 / 2 | 5/9 | 4/10 |
| 9 | Lindau W2/1.3 | 10/10 | 10/10 | 10/10 | 10/10 | 1 / 2 | 1 / 1 | 9/10 | 10/10 |
| 10 | Volketswil KI | 10/10 | 10/10 | 10/10 | 9/10 | 1 / 1 | 2 / 2 | 10/10 | 10/10 |

Varianten = Anzahl verschiedener Ausgaben (Werte + Fläche, ohne bzw. mit Kellergeschoss-Flag) innerhalb der 10 Abfragen; 1 = vollständig deterministisch.
