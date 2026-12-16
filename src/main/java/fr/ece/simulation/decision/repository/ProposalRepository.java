package fr.ece.simulation.decision.repository;

import fr.ece.simulation.decision.entities.Proposal;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface ProposalRepository extends ListCrudRepository<Proposal, UUID> {}
