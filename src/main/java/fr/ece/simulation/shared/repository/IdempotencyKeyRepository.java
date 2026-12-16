package fr.ece.simulation.shared.repository;

import fr.ece.simulation.shared.entities.IdempotencyKey;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface IdempotencyKeyRepository extends ListCrudRepository<IdempotencyKey, UUID> {}
