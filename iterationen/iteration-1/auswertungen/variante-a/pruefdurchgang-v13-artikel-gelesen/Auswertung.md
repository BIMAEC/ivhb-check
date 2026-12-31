# Prüfdurchgang v13: Atlas-Chat, 12 Adressen aus den harmonisierten Gemeinden × 3 Läufe

Stand 23.10.2026. Prompt: Fassung der App vom 23.10.2026 (kompakt, 9.4 k Zeichen, wie v8, zusätzlich das Feld `ivhb:ohneGrenzwert` mit einem Kurzgrund je weggelassener Grösse). Jeder Lauf in einem neuen Atlas-Chat, Eingabe wie die App sie erzeugt (Adresse, Parzellennummer, EGRID, Koordinaten, Gemeinde, Zone laut Plan).

**Auswahl:** eine Parzelle je Zonenart aus `zonen-harmonisierte-gemeinden/Parzellen-pro-Bauzone.csv` (Adresse auf der Parzelle, höchstens 5000 m²), 12 verschiedene Gemeinden, keine der früheren Testadressen.
**Referenz:** die strukturierten Zonendaten des Kantons (GIS-ZH WFS) für Vollgeschosse, Ausnützungs-/Baumassenziffer, Fassadenhöhe, Dach-, Attika-, Untergeschosse. Für Grenzabstände, Gesamthöhe und Kniestockhöhe gibt es keine Referenz im Plan (dort nur Beständigkeit und Plausibilität). Der Plan ist selbst keine Wahrheit; eine Abweichung heisst «prüfen», nicht «Atlas falsch».

## Kennzahlen

| Kennzahl | Wert |
|---|---|
| Läufe | 36 (12 Adressen × 3) |
| Adressen mit drei **identischen** Antworten | **4 von 12** |
| Werte, die zwischen Läufen wackeln (genannt/nicht genannt oder verschiedene Zahl) | 10 |
| Vergleichswerte mit Referenz im Plan | 34 |
| davon von Atlas **gleich** genannt (Mehrheit der drei Läufe) | 34 (100 %) |
| davon abweichend | 0 |
| davon von Atlas nicht genannt | 0 |
| Atlas nennt einen Wert, den der Plan nicht kennt (ohne Referenz) | 7 |
| Grundstücksfläche gleich dem Kataster (±1 %) | 36 von 36 Läufen mit Angabe |

Die drei Läufe einer Adresse sind nicht unabhängig (gleiche Frage, gleiche Quelle); die Kennzahlen zur Beständigkeit sind je Adresse zu lesen, nicht als Stichprobe von 36.

## Werte je Adresse (Mehrheit der drei Läufe; Referenz in Klammern)

| Adresse | Zone | Vollgeschosse | Ausnützungsziffer | Baumassenziffer | Fassadenhöhe | Gesamthöhe | Dachgeschosse | Attikageschosse | anrechenbare Untergeschosse | Kniestockhöhe | Grenzabstand gross | Grenzabstand klein |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Grossacherstrasse 23.1, 8904 Aesch ZH | W1B | 1 ✓ | – | – | 6 (Plan: –) | – | 1 ✓ | – | 1 ✓ | 1.5 | 10 | 5 |
| Oberdorfstrasse 15, 8114 Dänikon ZH | W 1.7 | – | – | 1.7 ✓ | 7.5 (Plan: –) | 11.5 | – | – | – | – | 9 | 5 |
| Sagenrainstrasse 44, 8320 Fehraltorf | W2.1 | – | – | 2.1 ✓ | 8.5 ✓ | – | – | – | – | – | 7 | 4 |
| Bettswilerstrasse 24, 8344 Bäretswil | W3/55 | 3 ✓ | 0.55 ✓ | – | 11 ✓ | – | 2 ✓ | – | 1 (Plan: –) | – | 12 | 6 |
| Brühlstrasse 42, 8311 Brütten | W3/60 | 3 ✓ | 0.6 ✓ | – | 9.5 ✓ | 13.5 | 1 ✓ | – | 1 ✓ | – | 10 | 4 |
| Neue Winterthurerstrasse 22, 8303 Bassersdorf | WG2 1.9 | 2 ✓ | – | 1.9 ✓ | 8.1 (Plan: –) | – | 2 ✓ | 1 ✓ | – | – | 10 | 5 |
| Ringstrasse 141, 8107 Buchs ZH | WG3 | 3 ✓ | 0.5 ✓ | – | 11.4 (Plan: –) | – | 2 ✓ | 1 ✓ | – | – | 11 | 6 |
| Breitenstrasse 5, 8914 Aeugst am Albis | K2B | 2 ✓ | 0.4 ✓ | – | – | – | 2 ✓ | – | 1 ✓ | – | 8 | 4 |
| Grundacherstrasse 2, 8108 Dällikon | Z | 3 ✓ | 0.7 ✓ | – | 13.5 ✓ | – | 2 ✓ | 1 ✓ | – | – | 5 | 5 |
| Kreuzstrasse 6b, 8635 Dürnten | G5.0 | – | – | 5 ✓ | 13.7 (Plan: –) | – | – | – | – | – | – | – |
| Werkhofstrasse 6, 8451 Kleinandelfingen | GIII | – | – | 4 ✓ | 11.5 (Plan: –) | 14.5 | – | – | – | 1.5 | 4 | 4 |
| Brestenbühlstrasse 44, 8182 Hochfelden | QE | – | – | – | – | – | – | – | – | – | – | – |

## Beständigkeit: Werte, die zwischen den drei Läufen wackeln

| Adresse | Zone | Grösse | Lauf 1 / 2 / 3 |
|---|---|---|---|
| Grossacherstrasse 23.1, 8904 Aesch ZH | W1B | Kniestockhöhe | – / 1.5 / 1.5 |
| Sagenrainstrasse 44, 8320 Fehraltorf | W2.1 | Kniestockhöhe | – / – / 1.5 |
| Bettswilerstrasse 24, 8344 Bäretswil | W3/55 | Kniestockhöhe | – / – / 1.5 |
| Neue Winterthurerstrasse 22, 8303 Bassersdorf | WG2 1.9 | Kniestockhöhe | – / 1.5 / – |
| Ringstrasse 141, 8107 Buchs ZH | WG3 | Kniestockhöhe | – / 1.5 / – |
| Grundacherstrasse 2, 8108 Dällikon | Z | Kniestockhöhe | – / 1.5 / – |
| Kreuzstrasse 6b, 8635 Dürnten | G5.0 | Kniestockhöhe | – / 1.5 / – |
| Kreuzstrasse 6b, 8635 Dürnten | G5.0 | Grenzabstand gross | – / 3.5 / – |
| Kreuzstrasse 6b, 8635 Dürnten | G5.0 | Grenzabstand klein | – / 3.5 / – |
| Werkhofstrasse 6, 8451 Kleinandelfingen | GIII | Kniestockhöhe | – / 1.5 / 1.5 |

## Abweichungen gegen den Plan

Keine.

## Atlas nennt etwas, das der Plan nicht kennt (nicht bestätigt, nicht widerlegt)

| Adresse | Grösse | Atlas |
|---|---|---|
| Grossacherstrasse 23.1, 8904 Aesch ZH | Fassadenhöhe | 6 |
| Oberdorfstrasse 15, 8114 Dänikon ZH | Fassadenhöhe | 7.5 |
| Bettswilerstrasse 24, 8344 Bäretswil | anrechenbare Untergeschosse | 1 |
| Neue Winterthurerstrasse 22, 8303 Bassersdorf | Fassadenhöhe | 8.1 |
| Ringstrasse 141, 8107 Buchs ZH | Fassadenhöhe | 11.4 |
| Kreuzstrasse 6b, 8635 Dürnten | Fassadenhöhe | 13.7 |
| Werkhofstrasse 6, 8451 Kleinandelfingen | Fassadenhöhe | 11.5 |

## Kniestockhöhe

Genannt in 10 von 36 Läufen: Grossacherstrasse 23.1, 8904 Aesch ZH (a0r2: 1.5 m); Grossacherstrasse 23.1, 8904 Aesch ZH (a0r3: 1.5 m); Sagenrainstrasse 44, 8320 Fehraltorf (a2r3: 1.5 m); Bettswilerstrasse 24, 8344 Bäretswil (a3r3: 1.5 m); Neue Winterthurerstrasse 22, 8303 Bassersdorf (a5r2: 1.5 m); Ringstrasse 141, 8107 Buchs ZH (a6r2: 1.5 m); Grundacherstrasse 2, 8108 Dällikon (a8r2: 1.5 m); Kreuzstrasse 6b, 8635 Dürnten (a9r2: 1.5 m); Werkhofstrasse 6, 8451 Kleinandelfingen (a10r2: 1.5 m); Werkhofstrasse 6, 8451 Kleinandelfingen (a10r3: 1.5 m). Der Plan kennt sie nicht, sie stammt aus dem kantonalen PBG (1.5 m) und wird nicht in jedem Lauf genannt.

## Läufe (Chat-Links)

| Lauf | Adresse | Chat |
|---|---|---|
| a0r1 | Grossacherstrasse 23.1, 8904 Aesch ZH | (Chat nicht veröffentlicht) |
| a0r2 | Grossacherstrasse 23.1, 8904 Aesch ZH | (Chat nicht veröffentlicht) |
| a0r3 | Grossacherstrasse 23.1, 8904 Aesch ZH | (Chat nicht veröffentlicht) |
| a1r1 | Oberdorfstrasse 15, 8114 Dänikon ZH | (Chat nicht veröffentlicht) |
| a1r2 | Oberdorfstrasse 15, 8114 Dänikon ZH | (Chat nicht veröffentlicht) |
| a1r3 | Oberdorfstrasse 15, 8114 Dänikon ZH | (Chat nicht veröffentlicht) |
| a2r1 | Sagenrainstrasse 44, 8320 Fehraltorf | (Chat nicht veröffentlicht) |
| a2r2 | Sagenrainstrasse 44, 8320 Fehraltorf | (Chat nicht veröffentlicht) |
| a2r3 | Sagenrainstrasse 44, 8320 Fehraltorf | (Chat nicht veröffentlicht) |
| a3r1 | Bettswilerstrasse 24, 8344 Bäretswil | (Chat nicht veröffentlicht) |
| a3r2 | Bettswilerstrasse 24, 8344 Bäretswil | (Chat nicht veröffentlicht) |
| a3r3 | Bettswilerstrasse 24, 8344 Bäretswil | (Chat nicht veröffentlicht) |
| a4r1 | Brühlstrasse 42, 8311 Brütten | (Chat nicht veröffentlicht) |
| a4r2 | Brühlstrasse 42, 8311 Brütten | (Chat nicht veröffentlicht) |
| a4r3 | Brühlstrasse 42, 8311 Brütten | (Chat nicht veröffentlicht) |
| a5r1 | Neue Winterthurerstrasse 22, 8303 Bassersdorf | (Chat nicht veröffentlicht) |
| a5r2 | Neue Winterthurerstrasse 22, 8303 Bassersdorf | (Chat nicht veröffentlicht) |
| a5r3 | Neue Winterthurerstrasse 22, 8303 Bassersdorf | (Chat nicht veröffentlicht) |
| a6r1 | Ringstrasse 141, 8107 Buchs ZH | (Chat nicht veröffentlicht) |
| a6r2 | Ringstrasse 141, 8107 Buchs ZH | (Chat nicht veröffentlicht) |
| a6r3 | Ringstrasse 141, 8107 Buchs ZH | (Chat nicht veröffentlicht) |
| a7r1 | Breitenstrasse 5, 8914 Aeugst am Albis | (Chat nicht veröffentlicht) |
| a7r2 | Breitenstrasse 5, 8914 Aeugst am Albis | (Chat nicht veröffentlicht) |
| a7r3 | Breitenstrasse 5, 8914 Aeugst am Albis | (Chat nicht veröffentlicht) |
| a8r1 | Grundacherstrasse 2, 8108 Dällikon | (Chat nicht veröffentlicht) |
| a8r2 | Grundacherstrasse 2, 8108 Dällikon | (Chat nicht veröffentlicht) |
| a8r3 | Grundacherstrasse 2, 8108 Dällikon | (Chat nicht veröffentlicht) |
| a9r1 | Kreuzstrasse 6b, 8635 Dürnten | (Chat nicht veröffentlicht) |
| a9r2 | Kreuzstrasse 6b, 8635 Dürnten | (Chat nicht veröffentlicht) |
| a9r3 | Kreuzstrasse 6b, 8635 Dürnten | (Chat nicht veröffentlicht) |
| a10r1 | Werkhofstrasse 6, 8451 Kleinandelfingen | (Chat nicht veröffentlicht) |
| a10r2 | Werkhofstrasse 6, 8451 Kleinandelfingen | (Chat nicht veröffentlicht) |
| a10r3 | Werkhofstrasse 6, 8451 Kleinandelfingen | (Chat nicht veröffentlicht) |
| a11r1 | Brestenbühlstrasse 44, 8182 Hochfelden | (Chat nicht veröffentlicht) |
| a11r2 | Brestenbühlstrasse 44, 8182 Hochfelden | (Chat nicht veröffentlicht) |
| a11r3 | Brestenbühlstrasse 44, 8182 Hochfelden | (Chat nicht veröffentlicht) |

## Begründung der weggelassenen Grenzwerte (`ivhb:ohneGrenzwert`)

| Kennzahl | Wert |
|---|---|
| Läufe mit dem Feld | 36 von 36 |
| Grössen pro Lauf (ohne die jeweils nicht geltende Dichteziffer) | 366 Lauf-Grössen |
| davon **weder genannt noch begründet** (stumm weggelassen) | **0** |
| davon **genannt und zugleich als nicht geregelt begründet** (Widerspruch) | **0** |
| Adressen, bei denen alle drei Läufe dieselben Grössen begründen | 3 von 12 |
| Antworten mit einer überzähligen Schlussklammer (ungültiges JSON, von der App repariert) | **0 von 36** |

Die Begründungen sind Atlas' Text und nicht geprüft; sie sind nur Anzeige in der App.
