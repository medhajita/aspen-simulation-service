package fr.ece.simulation.security.services;

/**
 * Permissions du service de simulation (CLAUDE.md §10). Aucun nom de rôle dans le code : le
 * Security Service décide qui a quelle permission.
 */
public enum Permission {
  SCENARIO_CREATE("scenario.create"),
  SCENARIO_READ("scenario.read"),
  SCENARIO_UPDATE("scenario.update"),
  SCENARIO_PUBLISH("scenario.publish"),
  SCENARIO_ARCHIVE("scenario.archive"),
  SCENARIO_IMPORT("scenario.import"),
  SIMULATION_START("simulation.start"),
  SIMULATION_READ("simulation.read"),
  SIMULATION_ADVANCE("simulation.advance"),
  SIMULATION_REPLAY("simulation.replay"),
  DECISION_CREATE("decision.create"),
  DECISION_CONFIRM("decision.confirm"),
  DECISION_CANCEL("decision.cancel"),
  AI_INTERPRET("ai.interpret"),
  SCORE_READ("score.read"),
  CLASS_READ("class.read"),
  CLASS_MANAGE("class.manage");

  private final String code;

  Permission(String code) {
    this.code = code;
  }

  public String code() {
    return code;
  }
}
