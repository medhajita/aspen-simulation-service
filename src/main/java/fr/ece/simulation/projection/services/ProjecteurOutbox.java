package fr.ece.simulation.projection.services;

import fr.ece.simulation.projection.repository.VuesMongo;
import fr.ece.simulation.shared.entities.OutboxEvent;
import fr.ece.simulation.shared.entities.OutboxEventStatus;
import fr.ece.simulation.shared.repository.OutboxEventRepository;
import java.util.List;
import java.util.OptionalDouble;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lit l'Outbox PostgreSQL et alimente les vues MongoDB, de façon asynchrone et idempotente.
 * PostgreSQL ne dépend jamais de MongoDB : si MongoDB est indisponible, les événements attendent.
 */
@Service
public class ProjecteurOutbox {

  private static final Logger LOG = LoggerFactory.getLogger(ProjecteurOutbox.class);

  private final OutboxEventRepository outbox;
  private final VuesMongo vues;
  private final JsonMapper jsonMapper;

  public ProjecteurOutbox(OutboxEventRepository outbox, VuesMongo vues, JsonMapper jsonMapper) {
    this.outbox = outbox;
    this.vues = vues;
    this.jsonMapper = jsonMapper;
  }

  /** Traite les événements en attente, dans l'ordre. */
  @Scheduled(fixedDelayString = "${aspen.projection.intervalle:1s}")
  public synchronized void traiterEnAttente() {
    for (OutboxEvent e : outbox.findTop100ByStatusOrderByCreatedAt(OutboxEventStatus.PENDING)) {
      try {
        appliquer(e);
        marquer(e, OutboxEventStatus.PUBLISHED);
      } catch (org.springframework.dao.DataAccessResourceFailureException indisponible) {
        LOG.warn("MongoDB indisponible, nouvel essai plus tard");
        return;
      } catch (RuntimeException erreur) {
        LOG.error("événement Outbox {} en échec", e.id(), erreur);
        marquer(e, OutboxEventStatus.FAILED);
      }
    }
  }

  /** Vide les vues et les reconstruit à partir de tous les événements de l'Outbox. */
  public synchronized void reconstruire() {
    vues.viderTout();
    for (OutboxEvent e :
        outbox.findByStatusInOrderByCreatedAt(
            List.of(
                OutboxEventStatus.PUBLISHED,
                OutboxEventStatus.FAILED,
                OutboxEventStatus.PENDING))) {
      appliquer(e);
      if (e.status() != OutboxEventStatus.PUBLISHED) {
        marquer(e, OutboxEventStatus.PUBLISHED);
      }
    }
  }

  // --- Application d'un événement --------------------------------------------------------------

  void appliquer(OutboxEvent e) {
    if (!"SIMULATION".equals(e.aggregateType())) {
      return;
    }
    JsonNode p = jsonMapper.readTree(e.payload().valeur());
    String simulation = p.get("simulationId").asString();
    long version = p.get("stateVersion").asLong();
    String organisation = p.get("organizationId").asString();
    String scenario = p.get("scenarioId").asString();
    Object score = brut(p.get("score"));

    vues.ecrireSiPlusRecent(
        VuesMongo.TABLEAU_DE_BORD,
        simulation,
        version,
        new Update()
            .set("organizationId", organisation)
            .set("studentId", p.get("studentId").asString())
            .set("scenarioId", scenario)
            .set("scenarioVersionId", p.get("scenarioVersionId").asString())
            .set("day", p.get("day").asInt())
            .set("status", p.get("status").asString())
            .set("cout", p.get("cout").asLong())
            .set("budget", p.get("budget").asLong())
            .set("qualite", p.get("qualite").asInt())
            .set("satisfaction", p.get("satisfaction").asInt())
            .set("echeance", p.get("echeance").asInt())
            .set("avancementPourcent", p.get("avancementPourcent").asInt())
            .set("score", score));

    vues.ecrireSiPlusRecent(
        VuesMongo.CHRONOLOGIE,
        simulation,
        version,
        new Update()
            .set("organizationId", organisation)
            .push(
                "days",
                new Document("day", p.get("day").asInt())
                    .append("cout", p.get("cout").asLong())
                    .append("qualite", p.get("qualite").asInt())
                    .append("satisfaction", p.get("satisfaction").asInt())
                    .append("avancementPourcent", p.get("avancementPourcent").asInt())
                    .append("evenements", brut(p.get("evenements")))));

    recalculerClasse(organisation);
    recalculerScenario(scenario, organisation);
  }

  /** Vue de la classe recalculée depuis les tableaux de bord : idempotente par construction. */
  private void recalculerClasse(String organisation) {
    List<Document> simulations =
        vues.parChamp(VuesMongo.TABLEAU_DE_BORD, "organizationId", organisation);
    List<Document> terminees = terminees(simulations);
    vues.remplacer(
        VuesMongo.CLASSE,
        organisation,
        new Document("simulations", simulations.size())
            .append("enCours", simulations.size() - terminees.size())
            .append("terminees", terminees.size())
            .append("scoreMoyen", moyenne(terminees))
            .append(
                "avancementMoyen",
                arrondi(
                    simulations.stream()
                        .mapToInt(d -> d.getInteger("avancementPourcent", 0))
                        .average())));
  }

  private void recalculerScenario(String scenario, String organisation) {
    List<Document> simulations = vues.parChamp(VuesMongo.TABLEAU_DE_BORD, "scenarioId", scenario);
    List<Document> terminees = terminees(simulations);
    List<Integer> scores = terminees.stream().map(ProjecteurOutbox::total).toList();
    vues.remplacer(
        VuesMongo.STATS_SCENARIO,
        scenario,
        new Document("organizationId", organisation)
            .append("simulations", simulations.size())
            .append("terminees", terminees.size())
            .append("scoreMoyen", moyenne(terminees))
            .append("scoreMin", scores.stream().min(Integer::compare).orElse(null))
            .append("scoreMax", scores.stream().max(Integer::compare).orElse(null)));
  }

  private static List<Document> terminees(List<Document> simulations) {
    return simulations.stream().filter(d -> "FINISHED".equals(d.getString("status"))).toList();
  }

  private static Double moyenne(List<Document> terminees) {
    return arrondi(terminees.stream().mapToInt(ProjecteurOutbox::total).average());
  }

  private static int total(Document d) {
    Document score = d.get("score", Document.class);
    return score == null ? 0 : score.getInteger("total", 0);
  }

  private static Double arrondi(OptionalDouble valeur) {
    return valeur.isPresent() ? Math.round(valeur.getAsDouble() * 10) / 10.0 : null;
  }

  /** JSON vers types BSON (Document, listes, nombres, textes). */
  private Object brut(JsonNode noeud) {
    if (noeud == null || noeud.isNull()) {
      return null;
    }
    String json = jsonMapper.writeValueAsString(noeud);
    return noeud.isArray() ? Document.parse("{\"v\":" + json + "}").get("v") : Document.parse(json);
  }

  private void marquer(OutboxEvent e, OutboxEventStatus statut) {
    outbox.save(
        new OutboxEvent(
            e.id(),
            e.aggregateType(),
            e.aggregateId(),
            e.eventType(),
            e.payload(),
            statut,
            e.createdAt()));
  }
}
