# Iteration 3: Weg vom Modell zum Urteil

Anhang D.4 der Masterarbeit. [Zur Übersicht](../README.md)

**Frage:** Wie entsteht ein nachvollziehbarer und praxistauglicher Weg vom Modell zum Urteil, der sich auf weitere Zonen übertragen lässt?

| Schritt (Tabelle 28) | Dateien |
|---|---|
| 1 Prüfmodul | [`vergleich-python-typescript/`](vergleich-python-typescript): Vergleich der Messwege vor dem Umstieg. Zwischenstände des [Prüfmoduls](https://github.com/BIMAEC/ivhb-check/tree/2f90c416aa00f20e1bb8b40fa4237250a8f76946/iterationen/iteration-3/pruefmodul), heute unter [`pruefmodul/`](../../pruefmodul) |
| 3 Zonenwerte | [`prompts/`](prompts): Fassungen 34 bis 51. Die Endfassung 54 steht unter [Prompt für die Zonenwerte](../../docs/prompt-zonenwerte.md) |
| 4 Messlinien | Zwischenstände der [Rückmeldung mit Messlinien im 3D](https://github.com/BIMAEC/ivhb-check/tree/2f90c416aa00f20e1bb8b40fa4237250a8f76946/iterationen/iteration-3/messlinien) |
| 5 Ontologie | [Zwischenstände](https://github.com/BIMAEC/ivhb-check/tree/2f90c416aa00f20e1bb8b40fa4237250a8f76946/iterationen/iteration-3/ontologie), heute im Repository [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| 7 IDS und Coaching | [`ids/`](ids): IDS, vom ersten Entwurf bis zur finalen Fassung mit zehn Spezifikationen. Zwischenstände der [3D-Modellierungsrichtlinie](https://github.com/BIMAEC/ivhb-check/tree/2f90c416aa00f20e1bb8b40fa4237250a8f76946/iterationen/iteration-3/richtlinie-3d), ohne Schriften und fremde Bibliotheken |
| 8 Testmodelle | [`modelle/`](modelle): Modelle C, D und E als IFC. [`ergebnisse/modelle-a-bis-e.csv`](ergebnisse/modelle-a-bis-e.csv): Zahl der Urteile je Modell (Tabelle 31) |
| Erweiterung (D.4.6) | [`browser-erweiterung/`](browser-erweiterung): Prüfung als Zusatz im unveränderten Viewer |

Die Schritte 2 (Geodaten) und 6 (Zugänge) sind Teil des aktuellen Prototyps. Das Plug-in zu Schritt 7 steht unter [Releases](https://github.com/BIMAEC/ivhb-check/releases).

## Testmodelle
Die Modelle C, D und E sind die Dateien, mit denen Tabelle 31 entstand. Entfernt ist nur der Benutzername im IFC. Die Modelle [A](https://ivhb-check.ch/demo/Modell_A.ifc) und [B](https://ivhb-check.ch/demo/Modell_B.ifc) stehen als Demomodelle bereit, dort in einer neueren Fassung als in Tabelle 31.

Die Modelle lassen sich im [Browser](https://ivhb-check.ch) oder mit der [Kommandozeile](../../docs/anleitung.md#auf-der-kommandozeile-prüfen-cli) prüfen. Die Geodaten werden bei jeder Prüfung neu abgerufen, das Ergebnis kann sich deshalb mit der Zeit ändern.
