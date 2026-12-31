# Technik

[← zurück zur Übersicht](../README.md)

[Was geprüft wird](#was-geprüft-wird) · [Aufbau](#aufbau) · [Vom Modell zum Urteil](#vom-modell-zum-urteil) · [Atlas](#atlas) · [Schnittstellen](#schnittstellen)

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

**Wo:** nur Kanton Zürich, nur Gemeinden mit einer harmonisierten BZO nach IVHB.

- **Zonen mit durchgesehenen Werten:** Bassersdorf W2L 1.5, Dürnten W 2.9, Elgg W2A, Embrach W3, Neftenbach WG2/45, Richterswil W2/30.
- **Andere Zonen:** nur im Viewer und mit Atlas-Konto. Der Baurechts-Chatbot Atlas schlägt die Werte vor, sie sind nicht durchgesehen.

## Aufbau

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/ivhb-check-aufbau-dunkel.svg">
  <img src="assets/ivhb-check-aufbau.svg" alt="Aufbau: Autorensoftware mit Plug-in, Viewer mit Prüfmodul, Dienste Atlas, Ontologie und Geodienste">
</picture>

Das Prüfmodul läuft auch ohne Viewer: auf der [Kommandozeile](anleitung.md#auf-der-kommandozeile-prüfen-cli) und über den
[MCP-Server](anleitung.md#mit-einem-ki-assistenten-prüfen-mcp) für KI-Assistenten.

| Teil | Aufgabe | Ort |
|---|---|---|
| **Ontologie** | Begriffe, Messabfragen und Regeln der IVHB und des Kantons | <https://w3id.org/ivhb>, Repository [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| **Zonendateien** | Grenzwerte einer Zone, je mit Fundstelle | `https://w3id.org/ivhb/zonen/<Zone>` |
| **Prüfmodul** | führt Messung und Regeln aus; enthält selbst keine Grenzwerte und keine Fachregeln | [`pruefmodul`](../pruefmodul/pakete/baurecht/src) (TypeScript) |
| **Viewer** | zeigt Modell, Urteile und Messlinien; angepasste Fassung von [ifc-lite](https://github.com/LTplus-AG/ifc-lite) | [`ifc-lite/apps/viewer`](../ifc-lite/apps/viewer) |
| **Kommandozeile (CLI)** | dieselbe Prüfung ohne Viewer, Ergebnis als JSON | [`ivhb-check-cli.mjs`](../ifc-lite/apps/viewer/public/cli/ivhb-check-cli.mjs) |
| **MCP-Server** | macht die CLI für KI-Assistenten nutzbar | [`ivhb-check-mcp.mjs`](../ifc-lite/apps/viewer/public/cli/ivhb-check-mcp.mjs) |
| **Modellierungsrichtlinie und IDS** | was das IFC-Modell enthalten muss | [Richtlinie in 3D](https://ivhb-check.ch/richtlinie/3d/index.html), [IDS-Datei](../pruefmodul/docs/ids/erzeugt) |

**Ordner in diesem Repository**

```text
ifc-lite/      Fork von ifc-lite, darin unser Viewer (apps/viewer)
pruefmodul/    Prüfmodul (pakete/baurecht), Ladeliste der Ontologie, erzeugte IDS
docs/          Bilder dieser Beschreibung
.github/       Veröffentlichung der Webseite, Vorlagen für Issues
```

**Verhältnis zu ifc-lite.** Der Ordner `ifc-lite/` ist unsere angepasste Fassung von
[ifc-lite](https://github.com/LTplus-AG/ifc-lite) (LTplus AG), abgeglichen am 10.12.2026. IFC-Leser, Geometrie, 3D-Anzeige und
IDS-Prüfer stammen von dort; ihre Beschreibung steht in [`ifc-lite/README.md`](../ifc-lite/README.md). Ergänzt haben wir:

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

## Vom Modell zum Urteil

Zuerst bestimmt das Prüfmodul aus der Georeferenz die Parzelle und ihre Zone. Aus dem IFC-Modell und den Geodaten bildet es einen
RDF-Graphen, der nur enthält, was die Prüfung braucht. Danach folgen vier Schritte, hier am Beispiel des Grenzabstands von Demo B:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/ivhb-check-ablauf-dunkel.svg">
  <img src="assets/ivhb-check-ablauf.svg" alt="Ablauf in vier Schritten: Messen, Seite bestimmen, Grenzwert wählen, Vergleichen">
</picture>

1. **Messen.** Messabfragen (SPARQL) aus der Ontologie berechnen an jeder Gebäudeseite den Abstand zur Grenze und die Fensterfläche.
2. **Seite bestimmen.** Eine Regel leitet daraus die Hauptwohnseite ab. In Elgg zählt dafür die Fensterfläche der Hauptwohnräume.
3. **Grenzwert wählen.** Regeln bestimmen, welcher Wert an dieser Seite gilt: Bedingung, Ausnahme, Vorrang, Zuschlag.
4. **Vergleichen.** SHACL vergleicht Messwert und Grenzwert. Fehlt eine Angabe, gibt es kein Urteil, sondern einen Grund.

Das Ergebnis ist das **Prüfpaket**: eine einzige Datei, die alles zu einer Prüfung bündelt, also Ort, Urteile mit Fundstelle, Gründe
und Hinweise. Viewer, Kommandozeile und KI-Assistent zeigen alle dasselbe Prüfpaket. Kein Sprachmodell fällt ein Urteil.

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
