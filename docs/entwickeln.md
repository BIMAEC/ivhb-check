# Entwickeln

[← zurück zur Übersicht](../README.md)

[Selbst bauen](#selbst-bauen) · [Tests ausführen](#tests-ausführen) · [Lizenzen](#lizenzen)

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
ivhb-check.ch veröffentlicht sie der Ablauf [`pages`](../.github/workflows/pages.yml).

**Wo ändere ich was?**

| Ziel | Ort |
|---|---|
| Grenzwert einer Gemeinde, Begriff, Messweise oder Regel | Ontologie, nicht hier: [BIMAEC/ivhb](https://github.com/BIMAEC/ivhb) |
| Geometriefunktionen | `pruefmodul/pakete/baurecht/src/geo3d.ts` und `geometrie/` |
| Lesen des IFC-Modells in den Ist-Graphen | `pruefmodul/pakete/baurecht/src/fakten/` |
| Abruf der Geodaten | `pruefmodul/pakete/baurecht/src/kontext/` |
| Anzeige der Ergebnisse | `ifc-lite/apps/viewer/src/lib/pruefergebnis/` und `ifc-lite/apps/viewer/src/lib/baurecht-kern/` |

## Tests ausführen

Tests der Prüfung im Viewer, nach dem Bauen im Ordner `ifc-lite/apps/viewer` mit gesetzter Variable `PRUEF_BAURECHT_SRC`:

```sh
pnpm exec tsx --import ./src/test/vite-module-hooks.mjs --test src/lib/pruefergebnis/*.test.* src/lib/baurecht-kern/*.test.*
```

Die Tests des Prüfmoduls selbst liegen nicht in diesem Repository.

## Lizenzen

| Teil | Lizenz |
|---|---|
| Viewer, Prüfmodul, CLI und MCP-Server | [MPL-2.0](../LICENSE) |
| ifc-lite, Grundlage des Viewers (LTplus AG und Mitwirkende) | MPL-2.0 |
| Ontologie und Zonendateien | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de) |

Geodaten: swisstopo und Kanton Zürich, zu den Bedingungen dieser Stellen.

Drittpakete behalten ihre eigene Lizenz, meist MIT oder Apache-2.0. Alle Texte stehen in der
[Liste der Drittlizenzen](https://ivhb-check.ch/THIRD_PARTY_NOTICES.txt). Wer mithelfen will: [CONTRIBUTING.md](../CONTRIBUTING.md).
