// Wie ../jena/Lauf.java, aber der ARQ-Optimierer ist mit -Dopt=aus abschaltbar (nur Modus «regeln»). Analyse 23.11., Bericht 9.12.
// Kleiner Jena-Läufer für den Dispatcher-Prototyp (nur Standard: SHACL, SPARQL, GeoSPARQL; keine eigene Funktion).
//   java -cp <jars> Lauf.java shacl  <bericht.ttl> <shapes.ttl> <daten.ttl>...
//   java -cp <jars> Lauf.java sparql <abfrage.rq>  <daten.ttl>...      (SELECT -> CSV auf stdout, CONSTRUCT -> Turtle)
import org.apache.jena.rdf.model.*;
import org.apache.jena.riot.*;
import org.apache.jena.query.*;
import org.apache.jena.shacl.*;
import org.apache.jena.sys.JenaSystem;
import org.apache.jena.geosparql.configuration.GeoSPARQLConfig;
import java.io.*;

public class LaufOpt {
  static Model lade(String[] a, int ab) {
    Model m = ModelFactory.createDefaultModel();
    for (int i = ab; i < a.length; i++) RDFDataMgr.read(m, a[i]);
    return m;
  }
  public static void main(String[] a) throws Exception {
    JenaSystem.init();
    if (a[0].equals("shacl")) {
      Model daten = lade(a, 3);
      Shapes shapes = Shapes.parse(RDFDataMgr.loadGraph(a[2]));
      ValidationReport r = ShaclValidator.get().validate(shapes, daten.getGraph());
      try (OutputStream o = new FileOutputStream(a[1])) { RDFDataMgr.write(o, r.getModel(), RDFFormat.TURTLE_PRETTY); }
      System.out.println("conforms=" + r.conforms() + " results=" + r.getEntries().size());
    } else if (a[0].equals("regeln")) {
      // regeln <aus.ttl> <datei>... : .rq-Dateien sind CONSTRUCT-Regeln in der gegebenen Reihenfolge, die übrigen Daten.
      // Jede Regel einmal über den ganzen Graphen, Ergebnis dazu (wie tools/zielbild/regeln.mjs). Zeiten je Regel auf stdout.
      Model m = ModelFactory.createDefaultModel();
      java.util.List<String> rq = new java.util.ArrayList<>();
      for (int i = 2; i < a.length; i++) { if (a[i].endsWith(".rq")) rq.add(a[i]); else RDFDataMgr.read(m, a[i]); }
      for (String f : rq) {
        long t = System.nanoTime();
        try (QueryExecution qe = QueryExecution.create().query(QueryFactory.read(f)).model(m).set(org.apache.jena.query.ARQ.optimization, !"aus".equals(System.getProperty("opt"))).build()) { m.add(qe.execConstruct()); }
        System.out.println(new File(f).getName() + " " + (System.nanoTime() - t) / 1000000);
      }
      try (OutputStream o = new FileOutputStream(a[1])) { RDFDataMgr.write(o, m, RDFFormat.NTRIPLES); }
    } else if (a[0].equals("sparql")) {
      GeoSPARQLConfig.setupMemoryIndex();
      Model daten = lade(a, 2);
      Query q = QueryFactory.read(a[1]);
      try (QueryExecution qe = QueryExecutionFactory.create(q, daten)) {
        if (q.isSelectType()) ResultSetFormatter.outputAsCSV(System.out, qe.execSelect());
        else if (q.isConstructType()) RDFDataMgr.write(System.out, qe.execConstruct(), RDFFormat.TURTLE_PRETTY);
        else System.out.println(qe.execAsk());
      }
    }
  }
}
