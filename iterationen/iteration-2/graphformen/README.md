# graph-konverter: die Original-Werkzeuge für die Graph-Optionen G2 und G3

Der Viewer erzeugt G2 (LBD) und G3 (ifcOWL) nicht selbst, sondern lässt die Original-Werkzeuge schreiben:
**IFCtoLBD** (G2) und **IFCtoRDF** mit ifcOWL (G3), beide Version 2.56.0 aus dem Repo `jyrkioraskari/IFCtoLBD` (Modul `IFCtoRDF` darin).
Sie sind Java-21-Programme; der Dev-Server des Viewers startet sie mit festen Argumenten (`apps/viewer/vite-plugins/graph-konverter.ts` im Fork). Docker wird nur einmal zum Bauen gebraucht, nicht im Betrieb.

## Ordner
Alles liegt **ausserhalb von Projektablage** (1.1 GB mit `node_modules`, Build-Ausgaben, Maven-Cache). Der Pfad steht in der Variable `GRAPH_KONVERTER_DIR` (hier `<lokal>/werkzeuge`), er ist nicht fest verdrahtet.

| Eintrag | Inhalt |
|---|---|
| `IFCtoLBD/` | geklonter Quellcode, gebaut (`target/`-Ordner) |
| `m2/` | Maven-Cache des Baus (die Abhängigkeiten) |
| `classpath.txt` | Klassenpfad von IFCtoLBD, Pfade des Build-Containers (`/src/...`, `/root/.m2/...`); das Plugin übersetzt sie |
| `jdk21/` | portables Eclipse Temurin JDK 21.0.13.9 (aus der MSI entpackt, nicht installiert) |
| `cls/` | übersetzte `Lbd.java` (entsteht beim ersten Aufruf) |
| `work/` | je Anfrage ein Ordner, danach gelöscht |

## Einrichten (einmal)
1. **JDK 21:** `winget download --id EclipseAdoptium.Temurin.21.JDK --download-directory <lokal>/werkzeuge\dl` (winget prüft die Prüfsumme), dann ohne Installation entpacken:
   `msiexec /a "<msi>" /qn TARGETDIR=<lokal>/werkzeuge\jdk21x` und den Ordner `PFiles64\Eclipse Adoptium\jdk-21.0.13.9-hotspot` nach `<lokal>/werkzeuge\jdk21` verschieben. Ein anderes JDK 21 geht auch: `GRAPH_KONVERTER_JAVA_HOME` setzen.
2. **Quellcode klonen und bauen.** Die Toolchain (JDK 21 und Maven) liefert das Docker-Image `maven:3-eclipse-temurin-21`; ohne Docker geht es mit eigenem JDK 21 und Maven:
   ```
   git clone --depth 1 https://github.com/jyrkioraskari/IFCtoLBD <lokal>/werkzeuge\IFCtoLBD
   docker run --rm -v <lokal>/werkzeuge\IFCtoLBD:/src -v <lokal>/werkzeuge\m2:/root/.m2 -w /src maven:3-eclipse-temurin-21 mvn -B -q -DskipTests -pl IFCtoRDF,IFCtoLBD -am package
   docker run --rm -v <lokal>/werkzeuge\IFCtoLBD:/src -v <lokal>/werkzeuge\m2:/root/.m2 -v <lokal>/werkzeuge:/out -w /src maven:3-eclipse-temurin-21 mvn -B -q -DskipTests -pl IFCtoLBD -am compile dependency:build-classpath -Dmdep.outputFile=/out/classpath.txt
   ```
3. **Variable setzen** und den Viewer starten: `GRAPH_KONVERTER_DIR=<lokal>/werkzeuge` (Benutzer-Umgebungsvariable oder `.env.local`). Der Dev-Server lädt die Route beim Start.

## Ablauf je Prüfung
Dialog «Baurecht prüfen», Graph G2 oder G3 → Viewer sendet den IFC-Text an `POST /api/graph-konverter?art=lbd|owl` → Dev-Server startet Java (`Lbd` bzw. `be.ugent.IfcSpfReader`) → Turtle → Viewer parst es, liest GlobalIds und Struktur aus dem Graph (`lib/graphvarianten/original.ts`).
Fehlt Java, die Variable oder ein Ordner, bricht die Prüfung mit einer Meldung ab. Es gibt **keinen stillen Rückfall** auf den Nachbau.

Gemessen (EFH_EL5324, 2-MB-Modell, 37'211 IFC-Einträge): IFCtoLBD 12 s (erster Aufruf 25 bis 31 s mit Übersetzen), 8'587 Tripel, 0.6 MB Turtle, im Browser (Chrome) ca. 34 MB Heap; IFCtoRDF 9 s, 263'000 Tripel, 56 MB Turtle, im Browser ca. 474 MB Heap (rund 13 KB je IFC-Eintrag). ifcOWL (G3) wird ab 60'000 Einträgen abgelehnt (erwartet rund 760 MB).

## Vergleich mit dem Nachbau
`lib/graphvarianten/lbd.ts` und `ifcOwl.ts` sind ein Nachbau (nur noch für Tests und Vergleich). `apps/viewer/scripts/vergleiche-graphen.ts` vergleicht Klassen und Eigenschaften mit den Originalausgaben. Ergebnis auf EFH_EL5324: `docs/DECISIONS.md` D-016.
