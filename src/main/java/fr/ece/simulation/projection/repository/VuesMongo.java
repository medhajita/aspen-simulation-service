package fr.ece.simulation.projection.repository;

import java.util.List;
import java.util.Optional;
import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Repository;

/**
 * Accès aux vues MongoDB (CLAUDE.md §7), toutes reconstructibles depuis l'Outbox. Les écritures
 * versionnées ne passent que si la version reçue est plus récente (idempotence).
 */
@Repository
public class VuesMongo {

  public static final String TABLEAU_DE_BORD = "simulation_dashboard";
  public static final String CHRONOLOGIE = "simulation_timeline";
  public static final String CLASSE = "teacher_class_overview";
  public static final String STATS_SCENARIO = "scenario_stats";
  public static final List<String> TOUTES =
      List.of(TABLEAU_DE_BORD, CHRONOLOGIE, CLASSE, STATS_SCENARIO);

  private final MongoTemplate mongo;

  public VuesMongo(MongoTemplate mongo) {
    this.mongo = mongo;
  }

  /**
   * Applique la mise à jour seulement si le document a une version plus ancienne que {@code
   * version} (ou n'existe pas). Renvoie faux si l'événement est déjà appliqué ou périmé.
   */
  public boolean ecrireSiPlusRecent(String collection, String id, long version, Update update) {
    Query siPlusAncien =
        Query.query(
            Criteria.where("_id")
                .is(id)
                .orOperator(
                    Criteria.where("version").lt(version),
                    Criteria.where("version").exists(false)));
    try {
      mongo.upsert(siPlusAncien, update.set("version", version), collection);
      return true;
    } catch (DuplicateKeyException dejaPlusRecent) {
      return false;
    }
  }

  public void remplacer(String collection, String id, Document document) {
    document.put("_id", id);
    mongo.save(document, collection);
  }

  public List<Document> parChamp(String collection, String champ, Object valeur) {
    return mongo.find(Query.query(Criteria.where(champ).is(valeur)), Document.class, collection);
  }

  public Optional<Document> parId(String collection, String id) {
    return Optional.ofNullable(mongo.findById(id, Document.class, collection));
  }

  public void viderTout() {
    TOUTES.forEach(mongo::dropCollection);
  }
}
