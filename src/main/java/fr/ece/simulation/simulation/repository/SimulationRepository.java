package fr.ece.simulation.simulation.repository;

import fr.ece.simulation.simulation.entities.Simulation;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface SimulationRepository extends ListCrudRepository<Simulation, UUID> {}
