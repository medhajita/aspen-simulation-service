package fr.ece.simulation.scenario.mapper;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.scenario.dtos.response.ScenarioResponse;
import fr.ece.simulation.scenario.dtos.response.VersionResponse;
import fr.ece.simulation.scenario.entities.Scenario;
import fr.ece.simulation.scenario.entities.ScenarioVersion;
import fr.ece.simulation.shared.jdbc.Json;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Conversions entre entités, DTO et contenu JSONB du scénario. */
@Component
public class ScenarioMapper {

  private final JsonMapper jsonMapper;

  public ScenarioMapper(JsonMapper jsonMapper) {
    this.jsonMapper = jsonMapper;
  }

  public Json versJson(ContenuScenario contenu) {
    return Json.of(jsonMapper.writeValueAsString(contenu));
  }

  public ContenuScenario versContenu(Json json) {
    return jsonMapper.readValue(json.valeur(), ContenuScenario.class);
  }

  /** SHA-256 du JSON sérialisé (ordre des champs fixe : celui des records). */
  public String empreinte(Json json) {
    try {
      byte[] hash =
          MessageDigest.getInstance("SHA-256")
              .digest(json.valeur().getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hash);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 indisponible", e);
    }
  }

  public ScenarioResponse versReponse(Scenario scenario, ScenarioVersion version) {
    return new ScenarioResponse(
        scenario.id(),
        scenario.organizationId(),
        scenario.ownerId(),
        scenario.title(),
        scenario.status(),
        scenario.source(),
        scenario.sourceProjectId(),
        scenario.createdAt(),
        version == null ? null : versReponse(version));
  }

  public VersionResponse versReponse(ScenarioVersion version) {
    return new VersionResponse(
        version.id(),
        version.versionNumber(),
        version.contentHash(),
        version.defaultsValidated(),
        version.publishedAt(),
        versContenu(version.content()));
  }
}
