package fr.ece.simulation.shared.entities;

/** Statut d'un événement de l'outbox. */
public enum OutboxEventStatus {
  PENDING,
  PUBLISHED,
  FAILED
}
