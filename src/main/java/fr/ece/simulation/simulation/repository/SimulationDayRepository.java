package fr.ece.simulation.simulation.repository;

import fr.ece.simulation.simulation.entities.SimulationDay;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface SimulationDayRepository extends ListCrudRepository<SimulationDay, UUID> {}
