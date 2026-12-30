# IVHB-Check: Baurechtliche Vorprüfung von IFC-Modellen

Dieser Prototyp misst ein Gebäudemodell im Format IFC und vergleicht die Masse mit dem Baurecht des Kantons Zürich. Zu jeder
geprüften Stelle nennt er Istwert, Grenzwert und Gesetzesstelle. Was geprüft wird und wie, steht nicht im Programm, sondern in
einer offenen Ontologie.

**Ausprobieren ohne Installation: <https://ivhb-check.ch>**, dort Demo A oder Demo B öffnen.

![IVHB-Check im Browser: Wohnhaus im Gelände, rechts die Ergebnisse](docs/assets/ivhb-check-ergebnis.png)

*Demo B in Elgg nach der Prüfung. Rechts stehen die Ergebnisse, geordnet nach den Kapiteln der IVHB. Gelände und Nachbargebäude: © swisstopo.*

> **Nicht amtlich.** Die Vorprüfung ersetzt weder die Baubewilligung noch die Beurteilung durch die Baubehörde oder eine
> Fachperson. Massgebend ist immer der Rechtstext.

Der Prototyp entstand in der Master-Thesis «Skalierbare Vorprüfung digitaler Bauwerksmodelle – KI-gestützte
Modellierungsunterstützung und Wissensgraphen im Schweizer Baubewilligungsverfahren» (FHNW, MSc Virtual Design and Construction,
HS 2026).

**Inhalt:** [Was geprüft wird](#was-geprüft-wird) · [Aufbau](#aufbau) · [Vom Modell zum Urteil](#vom-modell-zum-urteil) ·
[Im Browser](#im-browser-prüfen) · [Kommandozeile](#auf-der-kommandozeile-prüfen-cli) · [KI-Assistent](#mit-einem-ki-assistenten-prüfen-mcp) ·
[Ergebnis lesen](#ergebnis-lesen) · [Eigenes Modell](#eigenes-modell-vorbereiten) · [Neue Gemeinde](#neue-gemeinde-oder-zone) ·
[Selbst bauen](#selbst-bauen) · [Tests](#tests-und-belege) · [Grenzen](#grenzen) · [Lizenzen](#lizenzen) · [Zitieren](#zitieren)

## Was geprüft wird

| Bereich | Masse |
|---|---|
| Höhen und Geschosse | Gesamthöhe, Fassadenhöhe, Zahl der Voll-, Dach-, Attika- und Untergeschosse, Anteil der Dachaufbauten |
| Ausnützung | Ausnützungsziffer, Baumassenziffer, Gewerbeanteil |
| Abstände und Längen | Grenzabstand, Gebäudeabstand, Strassenabstand, Bau- und Abstandslinien, Gebäudelänge und -breite |
| Räume | lichte Höhe |

Geprüft wird nur, was Kanton oder Zone für das Grundstück festlegen: die Bau- und Zonenordnung (BZO) der Gemeinde, das Planungs- und
Baugesetz (PBG) und die Allgemeine Bauverordnung (ABV), mit den Begriffen der Interkantonalen Vereinbarung über die
Harmonisierung der Baubegriffe (IVHB).

**Wo:** nur Kanton Zürich, nur Gemeinden mit einer BZO nach den Begriffen der IVHB.

- **Zonen mit durchgesehenen Werten:** Bassersdorf W2L 1.5, Dürnten W 2.9, Elgg W2A, Embrach W3, Neftenbach WG2/45, Richterswil W2/30.
- **Andere Zonen:** nur im Viewer und mit Atlas-Konto. Der Baurechts-Chatbot Atlas schlägt die Werte vor, sie sind nicht durchgesehen.

## Aufbau

```mermaid
flowchart LR
  IFC[IFC-Modell] --> K
  G[Geodienste von Bund<br/>und Kanton Zürich] -->|Parzelle, Zone, Terrain,<br/>Nachbargebäude| K
  O[Ontologie und<br/>Zonendateien] -->|Messabfragen, Regeln,<br/>Grenzwerte| K
  K[Prüfmodul] --> P[Prüfpaket]
  P --> V[Viewer im Browser]
  P --> C[Kommandozeile]
  P --> M[MCP-Server für<br/>KI-Assistenten]
```

| Teil | Aufgabe | Ort |
|---|---|---|
| **Ontologie** | Begriffe, Messabfragen und Regeln der IVHB und des Kantons | <https://w3id.org/ivhb>, Repository [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| **Zonendateien** | Grenzwerte einer Zone, je mit Fundstelle | `https://w3id.org/ivhb/zonen/<Zone>` |
| **Prüfmodul** | führt Messung und Regeln aus; enthält selbst keine Grenzwerte und keine Fachregeln | [`pakete/baurecht/src`](pakete/baurecht/src) (TypeScript) |
| **Viewer** | zeigt Modell, Urteile und Messlinien; angepasste Fassung von [ifc-lite](https://github.com/LTplus-AG/ifc-lite) | [`apps/viewer`](apps/viewer) |
| **Kommandozeile (CLI)** | dieselbe Prüfung ohne Viewer, Ergebnis als JSON | [`ivhb-check-cli.mjs`](apps/viewer/public/cli/ivhb-check-cli.mjs) |
| **MCP-Server** | macht die CLI für KI-Assistenten nutzbar | [`ivhb-check-mcp.mjs`](apps/viewer/public/cli/ivhb-check-mcp.mjs) |
| **Modellierungsrichtlinie und IDS** | was das IFC-Modell enthalten muss | [Richtlinie in 3D](https://ivhb-check.ch/richtlinie/3d/index.html), [`docs/ids/erzeugt`](docs/ids/erzeugt) |

**Verhältnis zu ifc-lite.** Dieses Repository ist unsere angepasste Fassung von
[ifc-lite](https://github.com/LTplus-AG/ifc-lite) (LTplus AG), abgeglichen am 10.12.2026. IFC-Leser, Geometrie, 3D-Anzeige und
IDS-Prüfer stammen von dort; ihre Beschreibung steht in [`README-IFClite.md`](README-IFClite.md). Ergänzt haben wir:

- das Prüfmodul und seinen Aufruf im Browser,
- das Abrufen von Parzelle, Zone, Terrain und Nachbargebäuden,
- die Anzeige der Ergebnisse mit Messlinien, PDF und BCF,
- den Atlas-Chat und die Prüfung neuer Zonen,
- die Modellierungsrichtlinie, die Startseite mit Demomodellen, CLI und MCP-Server.

### Plug-ins für die Autorensoftware

| Software | Stand |
|---|---|
| **Revit 2027** | Plug-in «Baurechts-Coach»: hilft beim Modellieren, prüft die Angaben gegen die IDS und übergibt das Modell an den Viewer. [Download](https://github.com/BIMAEC/ivhb-viewer/releases/tag/revit-plugin-v1.0.0) |
| **Archicad 29** (Windows) | Plug-in «Baurechts-Coach» (**Beta**): lädt Kataster, Gelände und Gebäude, prüft die Angaben gegen die IDS, übergibt das Modell an den Viewer und öffnet die Rückmeldungen (BCF). [Download](https://github.com/BIMAEC/ivhb-viewer/releases/tag/archicad-plugin-v0.9.6-beta) |

Aus jeder anderen Software lässt sich das Modell als IFC-Datei prüfen.

## Vom Modell zum Urteil

1. **Ort bestimmen.** Aus der Georeferenz des Modells folgt die Parzelle, dazu ihre Zone.
2. **Ist-Graph bilden.** Aus dem IFC-Modell entsteht ein RDF-Graph mit den Bauteilen und Räumen, die die Prüfung braucht.
3. **Messen.** Messabfragen (SPARQL) aus der Ontologie berechnen die Masse, zum Beispiel den Grenzabstand jeder Gebäudeseite. Terrain
   und Nachbargebäude holt das Prüfmodul dafür live aus den Geodiensten.
4. **Grenzwert wählen.** Regeln bestimmen, welcher Wert an dieser Stelle gilt: Bedingung, Vorrang, Zuschlag.
5. **Vergleichen.** SHACL vergleicht Istwert und Grenzwert. Fehlt eine Angabe, gibt es kein Urteil, sondern einen Grund.

Das Ergebnis ist das **Prüfpaket**: eine einzige Datei, die alles zu einer Prüfung bündelt, also Ort, Urteile mit Fundstelle, Gründe
und Hinweise. Viewer, Kommandozeile und KI-Assistent zeigen alle dasselbe Prüfpaket. Kein Sprachmodell fällt ein Urteil.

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

![Messlinien am Wohnhaus: ein Abstand rot, zwei grün](docs/assets/ivhb-check-grenzabstand.png)

*Die Messlinien dazu im 3D: rot der verletzte Grenzabstand, grün die eingehaltenen. Gelände und Nachbargebäude: © swisstopo.*

## Eigenes Modell vorbereiten

- Das Modell braucht eine **Georeferenz in LV95**. Fehlt sie, bricht die Prüfung ab mit «Anker ausserhalb der Schweiz …
  Georeferenz fehlt?».
- Es muss auf einer Parzelle im Kanton Zürich stehen.
- Räume, Geschosse, Aussenwände und tragende Dachteile müssen als solche gekennzeichnet sein. Die
  [Modellierungsrichtlinie](https://ivhb-check.ch/richtlinie/3d/index.html) zeigt das am Modell, die
  [IDS](docs/ids/erzeugt/ivhb-pruefung-erzeugt.ids) prüft es (10 Spezifikationen).

![Modellierungsrichtlinie in 3D: links die Prüfpunkte, rechts die Angaben zur gewählten Aussenwand](docs/assets/ivhb-check-richtlinie.png)

*Die Modellierungsrichtlinie in 3D: Ein Klick auf ein Bauteil zeigt, welche Angaben es im IFC braucht.*

### Wie lange dauert es?

| Modell | Grösse | Dauer | Gemessen mit |
|---|---|---|---|
| Testmodelle A bis E (Wohnhäuser) | 3 bis 9 MB | 18 bis 37 Sekunden | Viewer auf ivhb-check.ch |
| Grosses Modell 1 | 26 MB | rund 14 Minuten | Kommandozeile, neben anderen Läufen |
| Grosses Modell 2 | 39 MB | rund 19 Minuten | Kommandozeile |

Gemessen auf einem Laptop mit Intel Core i9-14900HX und 32 GB Arbeitsspeicher.

**Der Viewer bricht nach 30 Minuten ab**, damit eine hängende Prüfung ihn nicht blockiert. Grosse Modelle darum auf der Kommandozeile prüfen, sie hat kein Zeitlimit.

Die meiste Zeit braucht das Messen, nicht das Laden. Entscheidend ist nicht nur die Dateigrösse, sondern wie viele Bauteile und
Räume zu messen sind und wie fein sie modelliert sind. Beim Modell mit 39 MB brauchte allein die Suche nach den Teilen der
Dachkonstruktion fast die Hälfte der Zeit (521 von 1132 Sekunden). Ein schlankes Architekturmodell ohne Möblierung und Haustechnik
dürfte schneller sein; gemessen haben wir das nicht.

## Neue Gemeinde oder Zone

Eine neue Zone ist eine neue Datei. Das Programm bleibt gleich.

1. **Werte holen.** Im Viewer im Register **Baurecht validieren** «Neue Zone erkunden» öffnen (Atlas-Konto nötig). Atlas wird dreimal
   gefragt. Oder von Hand: eine bestehende Datei als Vorlage nehmen, zum Beispiel
   [Embrach-W3.ttl](https://w3id.org/ivhb/zonen/Embrach-W3.ttl).
2. **Durchsehen.** Jeden Wert mit der BZO vergleichen. Auch festhalten, was die BZO nicht regelt. Je Zone sind das 35 bis 46 Punkte.
3. **Ausprobieren.** Nach der Freigabe nutzt der Viewer die Zone im eigenen Browser. Auf der Kommandozeile:

   ```sh
   node ivhb-check-cli.mjs MeinModell.ifc --zonen-ordner meine-zonen --aus pruefpaket.json
   ```

4. **Beitragen.** Die Datei als [Issue im Repository der Ontologie](https://github.com/BIMAEC/ivhb/issues) einreichen, mit Link zur
   BZO. Nach einer zweiten Durchsicht wird sie veröffentlicht und gilt für alle, ohne neue Version von Viewer oder CLI.

Ein anderer Kanton braucht mehr: ein eigenes Modul anstelle von `zuerich` und eigene Geodienste. Die Module beschreibt das
[README der Ontologie](https://github.com/BIMAEC/ivhb#readme).

## Selbst bauen

Nur nötig, wer Viewer oder Prüfmodul ändern will. Voraussetzung: git, Node.js 22 (ab 22.13) oder 24 und pnpm 10. Die Befehle sind für
eine Bash-Shell; unter Windows geht Git Bash.

```sh
git clone --depth 1 https://github.com/BIMAEC/ivhb-viewer.git
cd ivhb-viewer
pnpm install --frozen-lockfile
pnpm build:wasm:fetch
pnpm turbo build --filter='@ifc-lite/viewer^...'
node tools/pages/semantik-platzhalter.mjs
```

Das dauerte auf unserem Rechner rund 7 Minuten. Danach den Viewer starten:

```sh
cd apps/viewer
export PRUEF_BAURECHT_SRC="$PWD/../../pakete/baurecht/src"
pnpm dev --strictPort --port 3000
```

Der Viewer läuft unter <http://localhost:3000>. Bleibt das erste Modell leer («Geometry worker failed»), die Seite einmal neu laden.

Die fertige Webseite entsteht mit `npx vite build` (gleicher Ordner, gleiche Variable) in `apps/viewer/dist`. Sie besteht nur aus
Dateien und läuft auf jedem statischen Webserver; `vite preview` eignet sich nicht, dort lädt der Geometrie-Teil nicht. Auf
ivhb-check.ch veröffentlicht sie der Ablauf [`pages`](.github/workflows/pages.yml).

**Wo ändere ich was?**

| Ziel | Ort |
|---|---|
| Grenzwert einer Gemeinde, Begriff, Messweise oder Regel | Ontologie, nicht hier: [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| Geometriefunktionen | `pakete/baurecht/src/geo3d.ts` und `geometrie/` |
| Lesen des IFC-Modells in den Ist-Graphen | `pakete/baurecht/src/fakten/` |
| Abruf der Geodaten | `pakete/baurecht/src/kontext/` |
| Anzeige der Ergebnisse | `apps/viewer/src/lib/pruefergebnis/` und `apps/viewer/src/lib/baurecht-kern/` |

## Tests und Belege

Tests der Prüfung im Viewer, nach dem Bauen im Ordner `apps/viewer` mit gesetzter Variable `PRUEF_BAURECHT_SRC`:

```sh
pnpm exec tsx --import ./src/test/vite-module-hooks.mjs --test src/lib/pruefergebnis/*.test.* src/lib/baurecht-kern/*.test.*
```

Die Tests des Prüfmoduls selbst liegen nicht in diesem Repository.

Was in der Arbeit belegt ist:

| Prüfung | Ergebnis |
|---|---|
| Testfälle mit vorab festgelegter Erwartung | 37 von 37 Urteilen richtig |
| Fünf Testmodelle A bis E | 264 Urteile: 243 eingehalten, 21 verletzt |
| Dieselben fünf Modelle in Viewer, CLI und MCP-Server | 264 von 264 Urteilen gleich |
| Zonenwerte erneut mit Atlas verglichen | 176 von 186 Punkten gleich, keine falsche Zahl |

Von den 21 Verletzungen sind zwei absichtlich eingebaut und bestätigt. Die übrigen hatten keine vorab festgelegte Erwartung.

## Grenzen

- **Grosse Modelle:** rechnen lange, im Viewer nur bis 30 Minuten ([Dauer](#wie-lange-dauert-es)).
- **Terrain:** Verwendet wird das heutige Terrain (swissALTI3D), nicht das massgebende. Nach Aufschüttungen oder Abgrabungen können
  Höhen und Abstände abweichen.
- **Genauigkeit:** rund 1 cm. Werte knapp an der Grenze entsprechend lesen.
- **Grundstücksfläche:** aus dem Kataster, ohne Abzug von Erschliessungsflächen. Die Nutzungsziffern fallen eher zu günstig aus.
- **Ausnützung:** Die Ausnahmen nach § 10 ABV werden nicht abgezogen. Das ist eher zu streng.
- **Kniestock:** ab Oberkante der Geschossplatte gemessen, er kann zu klein sein.
- **Reihenhäuser:** Abstände entfallen nur an Seiten mit angebautem Nachbargebäude.
- **Nicht geprüft** werden unter anderem Lärmschutz, Gestaltung und Ermessensfragen.
- **Zonenwerte:** von Atlas vorgeschlagen und von den Verfassenden durchgesehen, nicht von einer unabhängigen Fachperson bestätigt.
- **Erprobung:** Ein Test mit Planenden und Behörden steht aus.

## Lizenzen

| Teil | Lizenz |
|---|---|
| Viewer, Prüfmodul, CLI und MCP-Server | [MPL-2.0](LICENSE) |
| ifc-lite, Grundlage des Viewers (LTplus AG und Mitwirkende) | MPL-2.0 |
| Ontologie und Zonendateien | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de) |

Geodaten: swisstopo und Kanton Zürich, zu den Bedingungen dieser Stellen.

## Zitieren

> Keller, L., Müller, D., 2027. Skalierbare Vorprüfung digitaler Bauwerksmodelle – KI-gestützte Modellierungsunterstützung und
> Wissensgraphen im Schweizer Baubewilligungsverfahren. Master-Thesis, MSc Virtual Design and Construction, Fachhochschule
> Nordwestschweiz FHNW, Muttenz.

Wer nur die Ontologie verwendet, zitiert sie nach den Angaben in [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb#zitierweise).

## Verfassende und Kontakt

Liane Keller ([@DPPIP3](https://github.com/DPPIP3)) und David Müller ([@BIMAEC](https://github.com/BIMAEC)). Praxispartner: Squaretech
GmbH, Anbieterin von Atlas.

Fragen und Fehler zum Prüfer: [Issue in diesem Repository](https://github.com/BIMAEC/ivhb-viewer/issues). Zu Begriffen, Regeln und
Zonen: [Issue bei der Ontologie](https://github.com/BIMAEC/ivhb/issues).
