package fr.ece.simulation.scenario.repository;

import fr.ece.simulation.scenario.entities.ScenarioVersion;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface ScenarioVersionRepository extends ListCrudRepository<ScenarioVersion, UUID> {}
