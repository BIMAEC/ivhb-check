# Anleitung

[← zurück zur Übersicht](../README.md)

[Im Browser prüfen](#im-browser-prüfen) · [Ergebnis lesen](#ergebnis-lesen) · [Eigenes Modell vorbereiten](#eigenes-modell-vorbereiten) · [Auf der Kommandozeile prüfen (CLI)](#auf-der-kommandozeile-prüfen-cli) · [Mit einem KI-Assistenten prüfen (MCP)](#mit-einem-ki-assistenten-prüfen-mcp)

## Im Browser prüfen

Voraussetzung: ein aktueller Browser mit WebGPU, zum Beispiel Edge oder Chrome.

1. <https://ivhb-check.ch> öffnen und Demo A wählen oder ein eigenes IFC-Modell laden.
2. Register **Baurechtsvorprüfung** öffnen. Die **IDS-Validierung** zeigt, welche Angaben im Modell fehlen.
3. Die Prüfung starten. Sie dauert bei einem Wohnhaus rund eine halbe Minute ([grosse Modelle](#wie-lange-dauert-es) viel länger).
4. Ein Urteil anklicken: Die Messlinie erscheint im 3D-Modell. Das Ergebnis lässt sich als PDF und BCF weitergeben.

Der «Rundgang» auf der Startseite führt durch alle Schritte.

**Datenschutz:** Das Modell bleibt auf dem eigenen Rechner. An die Geodienste gehen nur Koordinaten, Suchausschnitte und
Parzellenkennung (EGRID). Atlas wird nur nach einer Anmeldung gefragt und erhält Angaben zur Parzelle und einen Auszug des Ergebnisses.

| Demomodell | Ort | Erwartetes Ergebnis |
|---|---|---|
| [A](https://ivhb-check.ch/demo/Modell_A.ifc): Einfamilienhaus mit Satteldach | Embrach, Zone W3 | 57 Urteile, keines verletzt |
| [B](https://ivhb-check.ch/demo/Modell_B.ifc): Wohnhaus mit Attika | Elgg, Zone W2A | 44 Urteile, 2 verletzt (Baulinie, Grenzabstand) |

Die Geodaten sind live. Ändert ein Amt seine Daten, kann sich auch das Ergebnis ändern.

## Ergebnis lesen

Zu jeder geprüften Stelle, zum Beispiel einer Gebäudeseite, gibt es genau eine dieser Antworten:

| Der Viewer zeigt | Das heisst | Was tun? |
|---|---|---|
| **verletzt** | Der Grenzwert ist nicht eingehalten. | Projekt oder Modell anpassen |
| **erfüllt** | Der Grenzwert ist eingehalten. | nichts |
| **nicht prüfbar** | Eine Angabe fehlt. Das heisst **nicht** «in Ordnung». | Angabe ergänzen oder selbst prüfen |
| **nicht relevant** | Die Bestimmung gilt hier nicht, oder die Zone regelt nichts. | nichts |

Dazu kommen **Hinweise**: Punkte, die ein Mensch ansehen muss. Sie sind kein Urteil.

**Beispiel Demo B:** 2 verletzt, 42 erfüllt, 0 nicht prüfbar. Eine der zwei Verletzungen lautet: Eine Gebäudeseite steht 3.974 m von der
Grenze entfernt, verlangt sind mindestens 4 m (BZO Elgg, Art. 47).

![Messlinien am Wohnhaus: ein Abstand rot, zwei grün](assets/ivhb-check-grenzabstand.png)

*Die Messlinien dazu im 3D: rot der verletzte Grenzabstand, grün die eingehaltenen. Gelände und Nachbargebäude: © swisstopo.*

## Eigenes Modell vorbereiten

- Das Modell braucht eine **Georeferenz in LV95**. Fehlt sie, bricht die Prüfung ab mit «Anker ausserhalb der Schweiz …
  Georeferenz fehlt?».
- Es muss auf einer Parzelle im Kanton Zürich stehen.
- Räume, Geschosse, Aussenwände und tragende Dachteile müssen als solche gekennzeichnet sein. Die
  [Modellierungsrichtlinie](https://ivhb-check.ch/richtlinie/3d/index.html) zeigt das am Modell, die
  [IDS](../pruefmodul/docs/ids/erzeugt/ivhb-pruefung-erzeugt.ids) prüft es (10 Spezifikationen).

![Modellierungsrichtlinie in 3D: links die Prüfpunkte, rechts die Angaben zur gewählten Aussenwand](assets/ivhb-check-richtlinie.png)

*Die Modellierungsrichtlinie in 3D: Ein Klick auf ein Bauteil zeigt, welche Angaben es im IFC braucht.*

### Wie lange dauert es?

| Demomodell | Grösse | Im Viewer | Auf der Kommandozeile |
|---|---|---|---|
| A: Einfamilienhaus mit Satteldach | 3.4 MB | 23 Sekunden | 32 Sekunden |
| B: Wohnhaus mit Attika | 4.1 MB | 24 Sekunden | 31 Sekunden |

Viewer: Median aus drei Läufen der Auswertung vom 18.12.2026. Kommandozeile: ein Lauf am 30.12.2026. Beides auf einem Laptop mit Intel Core
i9-14900HX und 32 GB Arbeitsspeicher. Beim ersten Aufruf im Browser kann es länger dauern, wir haben 30 bis 38 Sekunden gemessen.

Grosse Modelle dauern viel länger: Eines mit 26 MB brauchte auf der Kommandozeile rund 14 Minuten. Die meiste Zeit braucht das Messen.
Entscheidend ist, wie viele Bauteile zu vergleichen sind.

**Der Viewer bricht nach 30 Minuten ab**, damit eine hängende Prüfung ihn nicht blockiert. Die Kommandozeile hat kein Zeitlimit.

## Auf der Kommandozeile prüfen (CLI)

Voraussetzung: [Node.js](https://nodejs.org) ab Version 22 und eine Internetverbindung. Zu installieren ist sonst nichts.

1. In einen leeren Ordner herunterladen:
   [ivhb-check-cli.mjs](https://ivhb-check.ch/cli/ivhb-check-cli.mjs) (36 MB) und [Modell_A.ifc](https://ivhb-check.ch/demo/Modell_A.ifc).
2. In diesem Ordner:

```sh
node ivhb-check-cli.mjs Modell_A.ifc --aus pruefpaket.json
```

Die letzte Zeile fasst zusammen:

```text
Modell_A.ifc: ok, fakten 5466, urteile 57 (verletzt 0), r3 0, hinweise 12, offen -, …
```

Das heisst: 57 Urteile, keines verletzt, 0 Stellen nicht prüfbar (`r3`), 12 Hinweise. Der Viewer zeigt 11 davon: Den
Hinweis zum angenommenen Höhenbezug (LN02) blendet er aus.

Neben `pruefpaket.json` liegt danach `pruefpaket.kontext.json` mit den abgerufenen Geodaten. Damit lässt sich der Lauf mit
denselben Geodaten wiederholen:

```sh
node ivhb-check-cli.mjs Modell_A.ifc --kontext pruefpaket.kontext.json --aus pruefpaket2.json
```

| Option | Bedeutung |
|---|---|
| `--aus <datei.json>` | Prüfpaket, das geschrieben wird (nötig) |
| `--kontext <datei.json>` | gespeicherte Geodaten und Zonenwerte statt der Geodienste |
| `--zonen-ordner <ordner>` | eigene Zonendateien statt der veröffentlichten; wirkt **nur ohne** `--kontext` |

Die Ontologie wird bei jedem Lauf von w3id.org geladen, auch mit `--kontext`.

**Das Prüfpaket (JSON)** enthält dieselben Ergebnisse unter diesen Namen:

| Feld | Entspricht im Viewer |
|---|---|
| `urteile` mit `"verletzt": true` oder `false` | verletzt, erfüllt |
| `r3` | nicht prüfbar, mit Grund (der Name stammt von der dritten Regel der ersten Fassung) |
| `zustaende` | nicht relevant: `nichtAnwendbar`, `nichtGeregelt`, `keineLinie` |
| `hinweise` | Hinweise |

```json
{ "mass": "grenzAbstand", "fokus": "1:seite:3", "ist": "3.974", "grenze": "4", "operator": "min",
  "verletzt": true, "fundstelle": "BZO Elgg, Art. 47" }
```

## Mit einem KI-Assistenten prüfen (MCP)

Der Assistent startet die Prüfung und erklärt das Ergebnis. Das Urteil kommt vom Prüfmodul.

1. [ivhb-check-mcp.mjs](https://ivhb-check.ch/cli/ivhb-check-mcp.mjs) in **denselben Ordner** wie die CLI legen, hier `C:/Pruefung`.
2. Den Server anmelden.

Claude Code:

```sh
claude mcp add baurecht -- node C:/Pruefung/ivhb-check-mcp.mjs
```

Claude Desktop, in `claude_desktop_config.json` (Einstellungen → Entwickler → Konfiguration bearbeiten):

```json
{
  "mcpServers": {
    "baurecht": { "command": "node", "args": ["C:/Pruefung/ivhb-check-mcp.mjs"] }
  }
}
```

3. Zum Beispiel fragen: «Prüfe C:/Pruefung/Modell_B.ifc und erkläre mir, was verletzt ist.»

| Werkzeug | Aufgabe |
|---|---|
| `pruefe` | prüft eine IFC-Datei; liefert Ort, verletzte Urteile, Gründe und Hinweise |
| `pruefpaket_lesen` | liest einzelne Einträge aus einem Prüfpaket, zum Beispiel nur die verletzten Grenzabstände |

Was der Assistent aus dem Prüfpaket liest, gelangt zu dessen Anbieter.
