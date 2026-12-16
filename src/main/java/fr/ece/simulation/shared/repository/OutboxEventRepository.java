package fr.ece.simulation.shared.repository;

import fr.ece.simulation.shared.entities.OutboxEvent;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface OutboxEventRepository extends ListCrudRepository<OutboxEvent, UUID> {}
