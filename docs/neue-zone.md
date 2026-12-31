# Neue Zone

[← zurück zur Übersicht](../README.md)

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
