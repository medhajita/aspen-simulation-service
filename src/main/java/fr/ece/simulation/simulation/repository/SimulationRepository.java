package fr.ece.simulation.simulation.repository;

import fr.ece.simulation.simulation.entities.Simulation;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface SimulationRepository extends ListCrudRepository<Simulation, UUID> {

  /** Simulations d'un étudiant dans sa classe, la plus récente d'abord. */
  List<Simulation> findByOrganizationIdAndStudentIdOrderByCreatedAtDesc(
      String organizationId, String studentId);

  /** Toutes les simulations d'une classe, la plus récente d'abord. */
  List<Simulation> findByOrganizationIdOrderByCreatedAtDesc(String organizationId);
}
