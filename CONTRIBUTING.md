# Mitwirken

Danke für Ihr Interesse an IVHB-Check. Das Projekt ist der Prototyp einer Master-Thesis (MSc VDC, FHNW, HS 2026) und wird von zwei Personen betreut.
Rückmeldungen sind willkommen, eine Antwort kann aber dauern.

## Wohin mit was?

| Anliegen | Ort |
|---|---|
| Falsches Prüfergebnis, Fehler im Viewer, in der Kommandozeile oder in einem Plug-in | [Issue in diesem Repository](https://github.com/BIMAEC/ivhb-check/issues) |
| Begriff, Regel, Grenzwert oder neue Zone | [Issue bei der Ontologie](https://github.com/BIMAEC/ivhb/issues) |
| Fehler im IFC-Leser, in der Geometrie oder der 3D-Anzeige | [ifc-lite](https://github.com/LTplus-AG/ifc-lite), wenn er auch dort auftritt |
| Sicherheitslücke | vertraulich, siehe [SECURITY.md](SECURITY.md) |

## Falsches Prüfergebnis melden

Am meisten hilft ein Fall, den man nachstellen kann:

- Gemeinde, Zone und Parzelle,
- was die Prüfung sagt und was richtig wäre, mit Artikel und Absatz,
- das Prüfpaket oder der PDF-Bericht, wenn möglich auch das IFC-Modell.

Issues sind öffentlich. Bitte nur Modelle anhängen, die veröffentlicht werden dürfen.

## Änderung vorschlagen

1. Zuerst ein Issue eröffnen und kurz beschreiben, was sich ändern soll. So arbeitet niemand vergeblich.
2. Einen Branch von `main` erstellen. Je Pull Request nur ein Thema.
3. Viewer bauen und starten, siehe [Selbst bauen](docs/entwickeln.md#selbst-bauen).
4. Prüfen: `pnpm typecheck` in `ifc-lite/apps/viewer` und die Tests, siehe [Tests ausführen](docs/entwickeln.md#tests-ausführen).
5. Im Pull Request schreiben, was Sie geprüft haben und was dabei herauskam.

Dabei gilt:

- **Fachregeln gehören in die Ontologie**, nicht in den Code. Das Prüfmodul enthält keine Grenzwerte.
- **Ändert sich ein Urteil,** braucht es ein Beispiel mit vorher hergeleitetem Ergebnis und die Fundstelle.
- **Neue Dateien** erhalten den Lizenzhinweis der MPL-2.0, siehe [LICENSE_HEADER.md](ifc-lite/LICENSE_HEADER.md).
- **Teile von ifc-lite** möglichst nicht ändern. Verbesserungen daran gehören zu [ifc-lite](https://github.com/LTplus-AG/ifc-lite), das eigene Regeln
  für Beiträge hat.
- **KI-Werkzeuge** sind erlaubt. Verantwortlich ist, wer den Beitrag einreicht.

## Lizenz der Beiträge

Beiträge zu diesem Repository stehen unter der [MPL-2.0](LICENSE). Sie behalten Ihr Urheberrecht. Eine Vereinbarung zum Unterschreiben gibt es nicht.
Die `CLA.md` im Ordner `ifc-lite` stammt von ifc-lite und gilt nur für Beiträge dort. Beiträge zur Ontologie stehen unter CC BY 4.0.

Es gilt der [Verhaltenskodex](CODE_OF_CONDUCT.md).
