package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import fr.ece.simulation.scenario.entities.Scenario;
import fr.ece.simulation.scenario.entities.ScenarioSource;
import fr.ece.simulation.scenario.entities.ScenarioStatus;
import fr.ece.simulation.scenario.entities.ScenarioVersion;
import fr.ece.simulation.scenario.repository.ScenarioRepository;
import fr.ece.simulation.scenario.repository.ScenarioVersionRepository;
import fr.ece.simulation.shared.jdbc.Json;
import fr.ece.simulation.simulation.entities.Simulation;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import fr.ece.simulation.simulation.repository.SimulationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

/** Vérifie le mapping Spring Data JDBC : UUID générés, JSONB et verrou optimiste. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class RepositoriesIT {

  @Autowired private ScenarioRepository scenarios;
  @Autowired private ScenarioVersionRepository versions;
  @Autowired private SimulationRepository simulations;
  @Autowired private JdbcTemplate jdbc;

  @Test
  void une_version_de_scenario_conserve_son_contenu_jsonb() {
    ScenarioVersion version = nouvelleVersion("{\"titre\": \"Projet\", \"budget\": 1000}");

    ScenarioVersion relue = versions.findById(version.id()).orElseThrow();

    assertThat(relue.scenarioId()).isEqualTo(version.scenarioId());
    assertThat(relue.createdAt()).isNotNull();
    Boolean egal =
        jdbc.queryForObject(
            "select ?::jsonb = '{\"budget\": 1000, \"titre\": \"Projet\"}'::jsonb",
            Boolean.class,
            relue.content().valeur());
    assertThat(egal).isTrue();
  }

  @Test
  void une_mise_a_jour_sur_une_version_perimee_est_refusee() {
    Simulation simulation =
        simulations.save(
            new Simulation(
                null,
                nouvelleVersion("{}").id(),
                "classe",
                "etudiant",
                "1",
                42L,
                SimulationStatus.IN_PROGRESS,
                0,
                null,
                null,
                null));
    Simulation avancee = simulations.save(avancer(simulation));

    assertThat(avancee.stateVersion()).isGreaterThan(simulation.stateVersion());
    assertThatThrownBy(() -> simulations.save(avancer(simulation)))
        .isInstanceOf(OptimisticLockingFailureException.class);
  }

  private ScenarioVersion nouvelleVersion(String contenu) {
    Scenario scenario =
        scenarios.save(
            new Scenario(
                null,
                "classe",
                "prof",
                "Scénario de test",
                ScenarioStatus.BROUILLON,
                ScenarioSource.MANUAL,
                null,
                null));
    assertThat(scenario.id()).isNotNull();
    return versions.save(
        new ScenarioVersion(null, scenario.id(), 1, Json.of(contenu), "hash", true, null, null));
  }

  private static Simulation avancer(Simulation s) {
    return new Simulation(
        s.id(),
        s.scenarioVersionId(),
        s.organizationId(),
        s.studentId(),
        s.engineVersion(),
        s.seed(),
        s.status(),
        s.currentDay() + 1,
        s.stateVersion(),
        s.finalScore(),
        s.createdAt());
  }
}
