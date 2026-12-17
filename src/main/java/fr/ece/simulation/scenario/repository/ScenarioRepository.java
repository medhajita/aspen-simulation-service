package fr.ece.simulation.scenario.repository;

import fr.ece.simulation.scenario.entities.Scenario;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface ScenarioRepository extends ListCrudRepository<Scenario, UUID> {

  List<Scenario> findByOrganizationIdOrderByCreatedAt(String organizationId);
}
