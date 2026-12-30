# Sicherheit

IVHB-Check ist der Prototyp einer Master-Thesis (MSc VDC, FHNW, HS 2026). Es gibt keinen Wartungsvertrag und keine zugesicherte Reaktionszeit.

## Sicherheitslücke melden

Bitte nicht als öffentliches Issue, sondern vertraulich über GitHub:
[Sicherheitslücke melden](https://github.com/BIMAEC/ivhb-viewer/security/advisories/new).

Hilfreich sind:

- was passiert und was Sie erwartet hätten,
- der betroffene Teil: Viewer (ivhb-check.ch), Prüfmodul, Kommandozeile, MCP-Server oder Plug-in für Revit oder Archicad,
- die Schritte zum Nachstellen, wenn möglich mit einem kleinen, erfundenen Modell. Bitte keine vertraulichen Projektdaten schicken.

## Wer ist zuständig?

- **Prüfmodul, Baurechtsteil des Viewers, Atlas-Anbindung, Plug-ins:** dieses Repository.
- **IFC-Leser, Geometrie und 3D-Anzeige:** Diese Teile stammen von [ifc-lite](https://github.com/LTplus-AG/ifc-lite). Tritt der Fehler auch dort
  auf, bitte [direkt bei ifc-lite melden](https://github.com/LTplus-AG/ifc-lite/security/policy).
- **Atlas:** Squaretech GmbH, [squaretech.ch](https://squaretech.ch).

Ein falsches Prüfergebnis ist keine Sicherheitslücke. Dafür bitte ein [Issue](https://github.com/BIMAEC/ivhb-viewer/issues) eröffnen.

## Unterstützte Version

Korrekturen gibt es nur für den neuesten Stand auf `main` und die neueste Version der Plug-ins.
