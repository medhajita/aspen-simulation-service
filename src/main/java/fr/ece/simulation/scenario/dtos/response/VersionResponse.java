package fr.ece.simulation.scenario.dtos.response;

import fr.ece.simulation.engine.ContenuScenario;
import java.time.Instant;
import java.util.UUID;

public record VersionResponse(
    UUID id,
    int versionNumber,
    String contentHash,
    boolean defaultsValidated,
    Instant publishedAt,
    ContenuScenario content) {}
