package fr.ece.simulation.shared.repository;

import fr.ece.simulation.shared.entities.OutboxEvent;
import fr.ece.simulation.shared.entities.OutboxEventStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface OutboxEventRepository extends ListCrudRepository<OutboxEvent, UUID> {

  List<OutboxEvent> findTop100ByStatusOrderByCreatedAt(OutboxEventStatus status);

  List<OutboxEvent> findByStatusInOrderByCreatedAt(List<OutboxEventStatus> statuts);
}
