package fr.ece.simulation.simulation.mapper;

import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.shared.jdbc.Json;
import fr.ece.simulation.simulation.dtos.response.SimulationResponse;
import fr.ece.simulation.simulation.entities.Simulation;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Conversions entre entités, DTO et états JSONB. */
@Component
public class SimulationMapper {

  private final JsonMapper jsonMapper;

  public SimulationMapper(JsonMapper jsonMapper) {
    this.jsonMapper = jsonMapper;
  }

  public Json versJson(Object valeur) {
    return Json.of(jsonMapper.writeValueAsString(valeur));
  }

  public EtatSimulation versEtat(Json json) {
    return jsonMapper.readValue(json.valeur(), EtatSimulation.class);
  }

  public SimulationResponse versReponse(Simulation s, EtatSimulation etat) {
    return new SimulationResponse(
        s.id(),
        s.scenarioVersionId(),
        s.studentId(),
        s.engineVersion(),
        s.status(),
        s.currentDay(),
        s.stateVersion(),
        s.createdAt(),
        etat);
  }
}
