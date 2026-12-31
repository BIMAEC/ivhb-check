# Iterationen des Prototyps

Dieser Ordner enthält ausgewählte Zwischenstände aus der Entwicklung von IVHB-Check. Er ergänzt Anhang D der Masterarbeit, in dem jede Iteration mit Frage, Entwicklung, Evaluation und Erkenntnissen beschrieben ist.

> **Historische Stände.** Die Dateien wurden nachträglich veröffentlicht und dienen dem Nachvollzug. Sie sind nicht der aktuelle Prototyp und werden nicht gepflegt. Für Prüfungen gilt nur der [aktuelle Stand](../README.md).

| Iteration | Frage | Anhang | Ordner |
|---|---|---|---|
| 1 | Kann Atlas die Grenzwerte einer Parzelle vollständig und beständig liefern? | D.2 | [iteration-1](iteration-1/README.md) |
| 2 | Wie soll Atlas an der Regelbildung beteiligt sein, und welchen Graphen braucht die Prüfung? | D.3 | [iteration-2](iteration-2/README.md) |
| 3 | Wie entsteht ein nachvollziehbarer Weg vom Modell zum Urteil? | D.4 | [iteration-3](iteration-3/README.md) |
| Final | Welche Anpassungen braucht der Prototyp für Veröffentlichung und Evaluation? | D.5 | [aktueller Stand](../README.md) |

## Entwicklung als Commits
Die Entwicklung lässt sich im [Verlauf dieses Ordners](https://github.com/BIMAEC/ivhb-check/commits/main/iterationen) Schritt für Schritt verfolgen. Der Titel jedes Commits nennt die Iteration und den Schritt im Anhang.

Es ist ein bereinigter Auszug aus der internen Versionsverwaltung. Aus über 2500 Commits sind 55 Etappen ausgewählt. Ihr Datum ist jenes des ursprünglichen Commits, bei zwei Etappen ohne Versionsverwaltung jenes der Dateien. Veröffentlicht wurden sie erst nachträglich am 31. Dezember 2026.

## Auswahl
- **Enthalten** sind Programmcode, Ontologien, Prompts, die Testmodelle C, D und E sowie eigene Auswertungen.
- **Nicht enthalten** sind die vollständigen Antworten von Atlas, Auszüge aus dem ÖREB-Kataster, die Plug-ins des Coachings sowie interne Notizen.
- **Geändert** wurden nur Angaben, die nicht zum Inhalt gehören: Lokale Pfade, Namen, interne Adressen und Links auf Chats sind ersetzt oder entfernt. Bei den Prompts der Iterationen 2 und 3 ist der Kopf gekürzt, der Wortlaut ist unverändert.
- **Lücken:** Vom ersten Prototyp und von den Prompts der Variante B in Iteration 1 gibt es keine Versionsgeschichte, nur die Dateien mit ihrem Datum. Von den Prompts der Variante A in Iteration 1 liegt nur der letzte Stand als Datei vor.

## Ausführen
Der Code der Iterationen wurde für die Veröffentlichung nicht neu getestet. Er setzt teils Werkzeuge, Modelle und Geodaten voraus, die hier nicht enthalten sind.

## Lizenz
Es gelten die Lizenzen des Repositorys: MPL-2.0 für Code, CC BY 4.0 für die Ontologien.
