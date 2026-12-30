# IVHB-Check: Baurechtliche Vorprüfung von IFC-Modellen

Dieser Prototyp misst ein Gebäudemodell im Format IFC und vergleicht die Masse mit dem Baurecht des Kantons Zürich. Zu jeder
geprüften Stelle nennt er Istwert, Grenzwert und Gesetzesstelle. Was geprüft wird und wie, steht nicht im Programm, sondern in
einer offenen Ontologie.

**Ausprobieren ohne Installation: <https://ivhb-check.ch>**, dort Demo A oder Demo B öffnen.

![IVHB-Check im Browser: Wohnhaus im Gelände mit rot markiertem Grenzabstand, rechts die Ergebnisse](docs/assets/ivhb-check-ergebnis.png)

*Demo B in Elgg nach der Prüfung. Rot im 3D und rechts in der Liste: Der Grenzabstand ist verletzt, 3.97 m statt mindestens 4 m. Gelände und Nachbargebäude: © swisstopo.*

> **Nicht amtlich.** Die Vorprüfung ersetzt weder die Baubewilligung noch die Beurteilung durch die Baubehörde oder eine
> Fachperson. Massgebend ist immer der Rechtstext.

Der Prototyp entstand in der Master-Thesis «Skalierbare Vorprüfung digitaler Bauwerksmodelle – KI-gestützte
Modellierungsunterstützung und Wissensgraphen im Schweizer Baubewilligungsverfahren» (FHNW, MSc Virtual Design and Construction,
HS 2026).

**Inhalt:** [Was geprüft wird](#was-geprüft-wird) · [Aufbau](#aufbau) · [Schnittstellen](#schnittstellen) · [Atlas](#atlas) · [Vom Modell zum Urteil](#vom-modell-zum-urteil) ·
[Im Browser](#im-browser-prüfen) · [Kommandozeile](#auf-der-kommandozeile-prüfen-cli) · [KI-Assistent](#mit-einem-ki-assistenten-prüfen-mcp) ·
[Ergebnis lesen](#ergebnis-lesen) · [Eigenes Modell](#eigenes-modell-vorbereiten) · [Neue Gemeinde](#neue-gemeinde-oder-zone) ·
[Selbst bauen](#selbst-bauen) · [Auswertung](#auswertung) · [Grenzen](#grenzen) · [Lizenzen](#lizenzen) · [Zitieren](#zitieren)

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

![Aufbau: Autorensoftware mit Plug-in, Viewer mit Prüfmodul, Dienste Atlas, Ontologie und Geodienste](docs/assets/ivhb-check-aufbau.png)

Das Prüfmodul läuft auch ohne Viewer: auf der [Kommandozeile](#auf-der-kommandozeile-prüfen-cli) und über den
[MCP-Server](#mit-einem-ki-assistenten-prüfen-mcp) für KI-Assistenten.

| Teil | Aufgabe | Ort |
|---|---|---|
| **Ontologie** | Begriffe, Messabfragen und Regeln der IVHB und des Kantons | <https://w3id.org/ivhb>, Repository [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| **Zonendateien** | Grenzwerte einer Zone, je mit Fundstelle | `https://w3id.org/ivhb/zonen/<Zone>` |
| **Prüfmodul** | führt Messung und Regeln aus; enthält selbst keine Grenzwerte und keine Fachregeln | [`pruefmodul`](pruefmodul/pakete/baurecht/src) (TypeScript) |
| **Viewer** | zeigt Modell, Urteile und Messlinien; angepasste Fassung von [ifc-lite](https://github.com/LTplus-AG/ifc-lite) | [`ifc-lite/apps/viewer`](ifc-lite/apps/viewer) |
| **Kommandozeile (CLI)** | dieselbe Prüfung ohne Viewer, Ergebnis als JSON | [`ivhb-check-cli.mjs`](ifc-lite/apps/viewer/public/cli/ivhb-check-cli.mjs) |
| **MCP-Server** | macht die CLI für KI-Assistenten nutzbar | [`ivhb-check-mcp.mjs`](ifc-lite/apps/viewer/public/cli/ivhb-check-mcp.mjs) |
| **Modellierungsrichtlinie und IDS** | was das IFC-Modell enthalten muss | [Richtlinie in 3D](https://ivhb-check.ch/richtlinie/3d/index.html), [IDS-Datei](pruefmodul/docs/ids/erzeugt) |

**Ordner in diesem Repository**

```text
ifc-lite/      Fork von ifc-lite, darin unser Viewer (apps/viewer)
pruefmodul/    Prüfmodul (pakete/baurecht), Ladeliste der Ontologie, erzeugte IDS
docs/          Bilder dieser Beschreibung
.github/       Veröffentlichung der Webseite, Vorlagen für Issues
```

**Verhältnis zu ifc-lite.** Der Ordner `ifc-lite/` ist unsere angepasste Fassung von
[ifc-lite](https://github.com/LTplus-AG/ifc-lite) (LTplus AG), abgeglichen am 10.12.2026. IFC-Leser, Geometrie, 3D-Anzeige und
IDS-Prüfer stammen von dort; ihre Beschreibung steht in [`ifc-lite/README.md`](ifc-lite/README.md). Ergänzt haben wir:

- das Prüfmodul und seinen Aufruf im Browser,
- das Abrufen von Parzelle, Zone, Terrain und Nachbargebäuden,
- die Anzeige der Ergebnisse mit Messlinien, PDF und BCF,
- den Atlas-Chat und die Prüfung neuer Zonen,
- die Modellierungsrichtlinie, die Startseite mit Demomodellen, CLI und MCP-Server.

### Plug-ins für die Autorensoftware

| Software | Stand |
|---|---|
| **Revit 2027** | Plug-in «Baurechts-Coach»: hilft beim Modellieren, prüft die Angaben gegen die IDS und übergibt das Modell an den Viewer. [Download](https://github.com/BIMAEC/ivhb-check/releases/tag/revit-plugin-v1.0.0) |
| **Archicad 29** (Windows) | Plug-in «Baurechts-Coach» (**Beta**): lädt Kataster, Gelände und Gebäude, prüft die Angaben gegen die IDS, übergibt das Modell an den Viewer und öffnet die Rückmeldungen (BCF). [Download](https://github.com/BIMAEC/ivhb-check/releases/tag/archicad-plugin-v0.9.6-beta) |

Aus jeder anderen Software lässt sich das Modell als IFC-Datei prüfen.

## Schnittstellen

**Dienste, die der Prototyp abfragt**

| Dienst | Schnittstelle | Liefert | Zugang |
|---|---|---|---|
| geo.admin.ch (swisstopo) | REST API, `api3.geo.admin.ch` | Parzelle, EGRID, Adressen | öffentlich |
| data.geo.admin.ch (swisstopo) | STAC API | Terrain swissALTI3D | öffentlich |
| Kanton Zürich | Web Feature Service, `maps.zh.ch/wfs/OGDZHWFS` | Zone, Nachbargebäude, Baulinien, Abstandslinien, Strassen | öffentlich |
| Ontologie und Zonendateien | HTTPS, `w3id.org/ivhb` | Begriffe, Messabfragen, Regeln, Grenzwerte als Turtle | öffentlich |
| Atlas (Squaretech) | HTTPS direkt aus dem Browser (CORS) | Antworten und Vorschläge für Grenzwerte | eigenes Konto, siehe [Atlas](#atlas) |

Geodaten und Ontologie werden bei jeder Prüfung neu geladen.

**Formate und Zugänge**

| Schnittstelle | Richtung | Zweck |
|---|---|---|
| IFC | hinein | Gebäudemodell aus der Autorensoftware |
| IDS | hinein | Modellanforderungen, für Viewer und Plug-ins dieselbe Datei |
| BCF | hinaus | Verletzungen und Hinweise als Themen, zurück in die Autorensoftware |
| PDF | hinaus | Bericht zur Prüfung |
| Prüfpaket (JSON) | hinaus | alle Urteile maschinenlesbar, für die Weiterverarbeitung |
| Kommandozeile (CLI) | Aufruf | viele Modelle nacheinander prüfen |
| MCP | Aufruf | Prüfung aus einem KI-Assistenten starten und lesen |

## Atlas

Atlas ist der Baurechtsassistent von [Squaretech](https://squaretech.ch), dem Praxispartner der Arbeit. Er antwortet auf Fragen zu Gesetzen und
Reglementen mit Quellenangaben. Im Prototyp hat er drei Aufgaben:

1. **Zonendateien vorbereiten.** Atlas schlägt die Grenzwerte einer Zone mit Fundstellen vor. Er wird dreimal gefragt, damit
   Abweichungen sichtbar werden. Danach vergleicht ein Mensch jeden Wert mit der BZO.
2. **Grenzwerte liefern, wo keine Zonendatei besteht.** Der Viewer fragt sie bei der Prüfung einmal ab. Das Ergebnis ist als
   unverbindlich gekennzeichnet, weil niemand die Werte durchgesehen hat.
3. **Fragen beantworten**, im Chat des Viewers und der Plug-ins.

**Atlas fällt kein Urteil.** Das macht immer das Prüfmodul nach festen Regeln. Atlas kann auf dieselbe Frage verschieden antworten und sich irren.

**Anbindung.** Der Viewer ruft Atlas direkt aus dem Browser auf, ohne Server dazwischen. Squaretech gibt dafür die Adresse des Viewers frei
(Cross-Origin Resource Sharing, CORS). Man meldet sich mit dem eigenen Atlas-Konto an (OAuth 2.0 mit PKCE). Die Anmeldung bleibt
im Browser und gilt nur für das offene Register. Atlas erhält die Frage, die Angaben zur Parzelle und bei Fragen zum Ergebnis einen
Auszug daraus, aber nie das IFC-Modell.

Ohne Atlas-Konto funktioniert alles ausser dem Chat und den Zonen ohne Zonendatei. Kommandozeile und MCP-Server fragen Atlas nie.

## Vom Modell zum Urteil

Zuerst bestimmt das Prüfmodul aus der Georeferenz die Parzelle und ihre Zone. Aus dem IFC-Modell und den Geodaten bildet es einen
RDF-Graphen, der nur enthält, was die Prüfung braucht. Danach folgen vier Schritte, hier am Beispiel des Grenzabstands von Demo B:

![Ablauf in vier Schritten: Messen, Seite bestimmen, Grenzwert wählen, Vergleichen](docs/assets/ivhb-check-ablauf.png)

1. **Messen.** Messabfragen (SPARQL) aus der Ontologie berechnen an jeder Gebäudeseite den Abstand zur Grenze und die Fensterfläche.
2. **Seite bestimmen.** Eine Regel leitet daraus die Hauptwohnseite ab. In Elgg zählt dafür die Fensterfläche der Hauptwohnräume.
3. **Grenzwert wählen.** Regeln bestimmen, welcher Wert an dieser Seite gilt: Bedingung, Ausnahme, Vorrang, Zuschlag.
4. **Vergleichen.** SHACL vergleicht Messwert und Grenzwert. Fehlt eine Angabe, gibt es kein Urteil, sondern einen Grund.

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
  [IDS](pruefmodul/docs/ids/erzeugt/ivhb-pruefung-erzeugt.ids) prüft es (10 Spezifikationen).

![Modellierungsrichtlinie in 3D: links die Prüfpunkte, rechts die Angaben zur gewählten Aussenwand](docs/assets/ivhb-check-richtlinie.png)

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
git clone --depth 1 https://github.com/BIMAEC/ivhb-check.git
cd ivhb-check/ifc-lite
pnpm install --frozen-lockfile
pnpm build:wasm:fetch
pnpm turbo build --filter='@ifc-lite/viewer^...'
node tools/pages/semantik-platzhalter.mjs
```

Das dauerte auf unserem Rechner rund 7 Minuten. Danach den Viewer starten:

```sh
cd apps/viewer
export PRUEF_BAURECHT_SRC="$PWD/../../../pruefmodul/pakete/baurecht/src"
pnpm dev --strictPort --port 3000
```

Der Viewer läuft unter <http://localhost:3000>. Bleibt das erste Modell leer («Geometry worker failed»), die Seite einmal neu laden.

Die fertige Webseite entsteht mit `npx vite build` (gleicher Ordner, gleiche Variable) in `ifc-lite/apps/viewer/dist`. Sie besteht nur aus
Dateien und läuft auf jedem statischen Webserver; `vite preview` eignet sich nicht, dort lädt der Geometrie-Teil nicht. Auf
ivhb-check.ch veröffentlicht sie der Ablauf [`pages`](.github/workflows/pages.yml).

**Wo ändere ich was?**

| Ziel | Ort |
|---|---|
| Grenzwert einer Gemeinde, Begriff, Messweise oder Regel | Ontologie, nicht hier: [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| Geometriefunktionen | `pruefmodul/pakete/baurecht/src/geo3d.ts` und `geometrie/` |
| Lesen des IFC-Modells in den Ist-Graphen | `pruefmodul/pakete/baurecht/src/fakten/` |
| Abruf der Geodaten | `pruefmodul/pakete/baurecht/src/kontext/` |
| Anzeige der Ergebnisse | `ifc-lite/apps/viewer/src/lib/pruefergebnis/` und `ifc-lite/apps/viewer/src/lib/baurecht-kern/` |

## Auswertung

Die Zahlen stammen aus der Master-Thesis, Kapitel 4.8.

| Prüfung | Grundlage | Ergebnis |
|---|---|---|
| Richtigkeit | 44 Testfälle | 42 Urteile richtig (davon 3 teilweise), 37 Messwerte richtig, alle 21 Testfälle mit Verstoss erkannt |
| Anwendbarkeit | Testmodelle A bis E | alle Prüfungen mit Ergebnis, beide eingebauten Verstösse erkannt |
| Gleiches Ergebnis auf allen Wegen | Testmodelle A bis E | 264 von 264 Urteilen gleich in Viewer, Kommandozeile und MCP-Server |
| Zonenwerte | 6 geprüfte Zonen, erneut mit Atlas abgefragt | 176 von 186 Festlegungen gleich, keine Zahl falsch abgelesen |
| Übertragbarkeit | je eine Wohnzone in 63 Gemeinden | 60 von 63 Zonendateien vollständig und formal fehlerfrei |
| Dauer | Testmodelle A bis E | 18 bis 37 Sekunden bis zum Ergebnis |
| Plug-in für Revit | 7 Einfamilienhäuser | 5 erfüllen alle Anforderungen der IDS |

### Testfälle und Verbreitung

Die Testfälle sind absichtlich schwierig, zum Beispiel ein Haus am Hang oder ein auskragender Balkon. Das richtige Ergebnis wurde
vorher aus Modell und Vorschrift hergeleitet. Die letzte Spalte zeigt die Verbreitung: in wie vielen der 63 Zürcher Gemeinden mit einer BZO
nach IVHB die geprüfte Regel vorkommt.

| Element | Testfälle | Urteil richtig | Messwert richtig | Regel kommt vor in |
|---|---|---|---|---|
| Gebäudelänge | 6 | 6 | 5 | 32 bis 53 |
| Fassadenhöhe | 9 | 8 | 6 | 54 |
| Grenzabstand | 7 | 7 (davon 2 teilweise) | 6 | 29 bis 63 |
| Geschosse | 5 | 5 | 5 | 40 |
| Ausnützungsziffer | 3 | 3 | 3 | 29 |
| Baumassenziffer | 2 | 2 | 2 | 20 |
| Abstände zu Linien | 5 | 5 (davon 1 teilweise) | 5 | 63, wo eine Linie festgelegt ist |
| Gebäudeabstand | 5 | 4 | 3 | 63 |
| Lichte Höhe | 2 | 2 | 2 | 63 |

Ein Messwert gilt als richtig, wenn er höchstens 0.10 m oder 0.01 vom hergeleiteten Wert abweicht. **Kein Verstoss wurde übersehen.** Alle falschen
Ergebnisse sind zu streng.

<details>
<summary>Alle 44 Testfälle</summary>

| Element | Geprüfte Situation | Urteil | Messwert | Gemeinden (von 63) |
|---|---|---|---|---|
| Gebäudelänge | kreisförmiger Grundriss | richtig | richtig | 53 |
| Gebäudelänge | L-Form | richtig | richtig | 53 |
| Gebäudelänge | Haus mit Garage und Kleinbauten | richtig | richtig | 53 |
| Gebäudelänge | drei Häuser, zwei davon zusammengebaut | richtig | richtig | 32 |
| Gebäudelänge | grösseres Untergeschoss | richtig | falsch | 53 |
| Gebäudelänge | zu langes Gebäude | richtig | richtig | 53 |
| Fassadenhöhe | Satteldach | richtig | richtig | 54 |
| Fassadenhöhe | gültige Attika | richtig | richtig | 54 |
| Fassadenhöhe | zu wenig zurückversetzte Attika | richtig | richtig | 54 |
| Fassadenhöhe | verschieden hohe Flügel | richtig | richtig | 54 |
| Fassadenhöhe | Haus am Hang | richtig | falsch | 54 |
| Fassadenhöhe | Pultdach | richtig | richtig | 54 |
| Fassadenhöhe | Walmdach | richtig | falsch | 54 |
| Fassadenhöhe | Zeltdach | richtig | falsch | 54 |
| Fassadenhöhe | Tonnendach | falsch | richtig | 54 |
| Grenzabstand | Hauptwohnseite und Baulinie vor einer Seite | richtig | richtig | 49 |
| Grenzabstand | Hauptwohnseite bei fast gleich langen Seiten | teilweise | richtig | 49 |
| Grenzabstand | zulässiger Erker | richtig | richtig | 63 |
| Grenzabstand | zu tiefer Balkon | richtig | richtig | 63 |
| Grenzabstand | zu breiter Vorsprung | richtig | falsch | 63 |
| Grenzabstand | Mehrlängenzuschlag bei einem Haus von 30 m | richtig | richtig | 29 |
| Grenzabstand | Haus über der Grenze | teilweise | richtig | 63 |
| Geschosse | Untergeschoss unter dem Terrain | richtig | richtig | 40 |
| Geschosse | herausragendes Untergeschoss | richtig | richtig | 40 |
| Geschosse | Untergeschoss am Hang | richtig | richtig | 40 |
| Geschosse | zu hoher Kniestock | richtig | richtig | 40 |
| Geschosse | gültige und ungültige Attika | richtig | richtig | 40 |
| Ausnützungsziffer | Normalfall | richtig | richtig | 29 |
| Ausnützungsziffer | angerechnetes Untergeschoss | richtig | richtig | 29 |
| Ausnützungsziffer | nicht angerechnetes Untergeschoss | richtig | richtig | 29 |
| Baumassenziffer | Höchst- und Mindestmass | richtig | richtig | 20 |
| Baumassenziffer | Erker und offener Balkon | richtig | richtig | 20 |
| Abstände zu Linien | Verkehrsbaulinie eingehalten | teilweise | richtig | 63 |
| Abstände zu Linien | Verkehrsbaulinie überschritten | richtig | richtig | 63 |
| Abstände zu Linien | Waldabstandslinie eingehalten | richtig | richtig | 63 |
| Abstände zu Linien | Waldabstandslinie überschritten | richtig | richtig | 63 |
| Abstände zu Linien | Gewässerabstandslinie überschritten | richtig | richtig | 63 |
| Gebäudeabstand | Abstand zum Nachbargebäude | richtig | richtig | 63 |
| Gebäudeabstand | knapp am Mindestmass | richtig | richtig | 63 |
| Gebäudeabstand | Haus mit Tiefgarage | falsch | falsch | 63 |
| Gebäudeabstand | Kleinbaute | richtig | falsch | 63 |
| Gebäudeabstand | Ersatzbau | richtig | richtig | 63 |
| Lichte Höhe | zu tiefe Decke | richtig | richtig | 63 |
| Lichte Höhe | Dachraum unter der Schräge | richtig | richtig | 63 |

</details>

Woher die Abweichungen kommen:

- **Bauteile unter dem Terrain:** Ragt ein Bauteil an einer Stelle aus dem Terrain, zählt sein ganzer Umriss. Das ist die wichtigste Schwäche.
- **Dachformen:** Beim Walm- und beim Zeltdach ist die Fassadenhöhe 0.1 bis 0.3 m zu hoch. Beim Tonnendach gilt ein Stück am Giebel als Traufe.
- **Dachrand:** Beim Haus am Hang und bei der Kleinbaute weicht der Messwert 0.1 bis 0.2 m ab.

### Testmodelle

| Modell | Eingehalten | Verletzt | Verletzte Masse |
|---|---|---|---|
| A | 57 | 0 | keine |
| B | 42 | 2 | Verkehrsbaulinie, Grenzabstand (beide absichtlich eingebaut) |
| C | 40 | 1 | Zahl der Untergeschosse |
| D | 74 | 9 | Grenzabstand, Verkehrsbaulinie, Gebäudeabstand, Ausnützungsziffer |
| E | 30 | 9 | Grenzabstand, Verkehrsbaulinie, Gebäudeabstand |

Die Modelle C bis E sind nicht für die geprüfte Parzelle entworfen, Verletzungen waren darum zu erwarten. Insgesamt sind 21 der 264 Urteile
verletzt. Für die 19 ausser denen von Modell B gab es keine vorab festgelegte Erwartung.

### Tests ausführen

Tests der Prüfung im Viewer, nach dem Bauen im Ordner `ifc-lite/apps/viewer` mit gesetzter Variable `PRUEF_BAURECHT_SRC`:

```sh
pnpm exec tsx --import ./src/test/vite-module-hooks.mjs --test src/lib/pruefergebnis/*.test.* src/lib/baurecht-kern/*.test.*
```

Die Tests des Prüfmoduls selbst liegen nicht in diesem Repository.

## Grenzen

- **Grosse Modelle:** rechnen lange, im Viewer nur bis 30 Minuten ([Dauer](#wie-lange-dauert-es)).
- **Terrain:** Verwendet wird das heutige Terrain (swissALTI3D), nicht das massgebende. Nach Aufschüttungen oder Abgrabungen können
  Höhen und Abstände abweichen.
- **Genauigkeit:** Knappe Urteile sind nicht belastbar. Die Prüfung vergleicht ohne Toleranz, in der Auswertung galten aber Abweichungen bis 0.10 m
  als richtig. Bei Höhen über Terrain kommt die Ungenauigkeit des Höhenmodells von 0.3 bis 0.5 m dazu.
- **Bauteile unter dem Terrain:** Ragt ein Untergeschoss an einer Stelle heraus, zählt sein ganzer Umriss. Das ist zu streng.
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

Drittpakete behalten ihre eigene Lizenz, meist MIT oder Apache-2.0. Alle Texte stehen in der
[Liste der Drittlizenzen](https://ivhb-check.ch/THIRD_PARTY_NOTICES.txt). Wer mithelfen will: [CONTRIBUTING.md](CONTRIBUTING.md).

## Zitieren

> Keller, L., Müller, D., 2027. Skalierbare Vorprüfung digitaler Bauwerksmodelle – KI-gestützte Modellierungsunterstützung und
> Wissensgraphen im Schweizer Baubewilligungsverfahren. Master-Thesis, MSc Virtual Design and Construction, Fachhochschule
> Nordwestschweiz FHNW, Muttenz.

Wer nur die Ontologie verwendet, zitiert sie nach den Angaben in [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb#zitierweise).

## Verfassende und Kontakt

Liane Keller ([@DPPIP3](https://github.com/DPPIP3)) und David Müller ([@BIMAEC](https://github.com/BIMAEC)). Praxispartner: Squaretech
GmbH, Anbieterin von Atlas.

Fragen und Fehler zum Prüfer: [Issue in diesem Repository](https://github.com/BIMAEC/ivhb-check/issues). Zu Begriffen, Regeln und
Zonen: [Issue bei der Ontologie](https://github.com/BIMAEC/ivhb/issues).
