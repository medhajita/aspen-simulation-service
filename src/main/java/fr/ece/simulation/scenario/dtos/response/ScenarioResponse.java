package fr.ece.simulation.scenario.dtos.response;

import fr.ece.simulation.scenario.entities.ScenarioSource;
import fr.ece.simulation.scenario.entities.ScenarioStatus;
import java.time.Instant;
import java.util.UUID;

/** Scénario et sa dernière version. */
public record ScenarioResponse(
    UUID id,
    String organizationId,
    String ownerId,
    String title,
    ScenarioStatus status,
    ScenarioSource source,
    String sourceProjectId,
    Instant createdAt,
    VersionResponse latestVersion) {}
