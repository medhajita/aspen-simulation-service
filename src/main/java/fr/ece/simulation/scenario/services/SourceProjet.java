package fr.ece.simulation.scenario.services;

import java.util.List;
import java.util.Optional;

/**
 * Port vers le PMS (CLAUDE.md §11). Le JWT de l'utilisateur est transmis tel quel. Implémentation
 * de développement : projet d'exemple ; implémentation réelle à l'intégration finale.
 */
public interface SourceProjet {

  List<ProjetPms.Resume> projets(String jeton);

  Optional<ProjetPms> projet(String id, String jeton);
}
