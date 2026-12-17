package fr.ece.simulation.shared.outbox;

import fr.ece.simulation.shared.entities.OutboxEvent;
import fr.ece.simulation.shared.entities.OutboxEventStatus;
import fr.ece.simulation.shared.jdbc.Json;
import fr.ece.simulation.shared.repository.OutboxEventRepository;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Écrit un événement dans {@code outbox_events}, dans la même transaction que le changement d'état
 * (CLAUDE.md §7). Les vues MongoDB sont alimentées ensuite, de façon asynchrone.
 */
@Component
public class Outbox {

  private final OutboxEventRepository evenements;
  private final JsonMapper jsonMapper;

  public Outbox(OutboxEventRepository evenements, JsonMapper jsonMapper) {
    this.evenements = evenements;
    this.jsonMapper = jsonMapper;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void publier(String typeAgregat, UUID idAgregat, String typeEvenement, Object charge) {
    evenements.save(
        new OutboxEvent(
            null,
            typeAgregat,
            idAgregat,
            typeEvenement,
            Json.of(jsonMapper.writeValueAsString(charge)),
            OutboxEventStatus.PENDING,
            null));
  }
}
