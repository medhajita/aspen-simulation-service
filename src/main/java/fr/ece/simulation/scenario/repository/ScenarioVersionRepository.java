package fr.ece.simulation.scenario.repository;

import fr.ece.simulation.scenario.entities.ScenarioVersion;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface ScenarioVersionRepository extends ListCrudRepository<ScenarioVersion, UUID> {

  List<ScenarioVersion> findByScenarioId(UUID scenarioId);

  Optional<ScenarioVersion> findFirstByScenarioIdOrderByVersionNumberDesc(UUID scenarioId);

  Optional<ScenarioVersion> findFirstByScenarioIdAndPublishedAtIsNotNullOrderByVersionNumberDesc(
      UUID scenarioId);
}
