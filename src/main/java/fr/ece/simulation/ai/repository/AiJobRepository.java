package fr.ece.simulation.ai.repository;

import fr.ece.simulation.ai.entities.AiJob;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface AiJobRepository extends ListCrudRepository<AiJob, UUID> {}
