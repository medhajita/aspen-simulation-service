package fr.ece.simulation.simulation.services;

import fr.ece.simulation.engine.Decision;
import java.util.List;
import java.util.UUID;

/**
 * Port vers les décisions confirmées, implémenté par le module {@code decision} (le module
 * simulation n'en dépend pas, pour éviter un cycle).
 */
public interface DecisionsDuJour {

  /** Décision confirmée, avec son identifiant pour la marquer ensuite. */
  record DecisionConfirmee(UUID id, Decision commande) {}

  /** Décisions {@code PENDING} qui s'appliquent ce jour-là, dans l'ordre de confirmation. */
  List<DecisionConfirmee> aAppliquer(UUID simulationId, int jour);

  void marquerAppliquees(List<UUID> ids);

  /** Décision devenue impossible au moment de s'appliquer. */
  void marquerAnnulees(List<UUID> ids);

  /** Décisions {@code APPLIED} d'un jour donné, dans l'ordre de confirmation (pour le rejeu). */
  List<Decision> appliquees(UUID simulationId, int jour);
}
