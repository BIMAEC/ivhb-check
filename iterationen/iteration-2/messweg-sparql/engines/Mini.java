import org.apache.jena.rdf.model.*;
import org.apache.jena.riot.*;
import org.apache.jena.query.*;
import org.apache.jena.sparql.algebra.*;
import org.apache.jena.sys.JenaSystem;
import java.io.*;
public class Mini {
  public static void main(String[] a) throws Exception {
    JenaSystem.init();
    Model m = ModelFactory.createDefaultModel();
    RDFDataMgr.read(m, new StringReader(a[0]), null, Lang.TURTLE);
    Query q = QueryFactory.create(a[1]);
    System.out.println("Algebra:\n" + Algebra.compile(q));
    System.out.println("optimiert:\n" + Algebra.optimize(Algebra.compile(q)));
    for (String opt : new String[]{"an", "aus"}) {
      try (QueryExecution qe = QueryExecution.create().query(q).model(m)
             .set(org.apache.jena.query.ARQ.optimization, opt.equals("an")).build()) {
        System.out.println("Optimierer " + opt + ":");
        ResultSetFormatter.out(System.out, qe.execSelect(), q);
      }
    }
  }
}
