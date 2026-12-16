package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/** Vérifie le schéma créé par Flyway sur une base vide (CLAUDE.md §7 et §13). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class SchemaIT {

  @Autowired private JdbcTemplate jdbc;

  @Test
  void les_neuf_tables_existent() {
    List<String> tables =
        jdbc.queryForList(
            "select table_name from information_schema.tables"
                + " where table_schema = 'public' and table_name <> 'flyway_schema_history'",
            String.class);

    assertThat(tables)
        .containsExactlyInAnyOrder(
            "scenarios",
            "scenario_versions",
            "simulations",
            "simulation_days",
            "proposals",
            "decisions",
            "ai_jobs",
            "idempotency_keys",
            "outbox_events");
  }

  @Test
  void les_identifiants_sont_generes_par_la_base() {
    UUID id = insererScenario();
    assertThat(id).isNotNull();
  }

  @Test
  void un_statut_inconnu_est_refuse() {
    assertThatThrownBy(() ->
            jdbc.update(
                "insert into scenarios (organization_id, owner_id, title, status, source)"
                    + " values ('classe', 'prof', 'titre', 'INCONNU', 'MANUAL')"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void une_version_de_scenario_est_unique_par_numero() {
    UUID scenario = insererScenario();
    insererVersion(scenario, 1);

    assertThatThrownBy(() -> insererVersion(scenario, 1))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void un_jour_de_simulation_est_unique() {
    UUID simulation = insererSimulation();
    insererJour(simulation, 1);

    assertThatThrownBy(() -> insererJour(simulation, 1))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void une_proposition_donne_au_plus_une_decision() {
    UUID simulation = insererSimulation();
    UUID proposition =
        jdbc.queryForObject(
            "insert into proposals (simulation_id, source, command, expected_state_version,"
                + " status, expires_at)"
                + " values (?, 'SUGGESTED', '{}', 0, 'PENDING', now()) returning id",
            UUID.class,
            simulation);
    String decision =
        "insert into decisions (simulation_id, proposal_id, command, apply_on_day, status)"
            + " values (?, ?, '{}', 2, 'PENDING')";
    jdbc.update(decision, simulation, proposition);

    assertThatThrownBy(() -> jdbc.update(decision, simulation, proposition))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void une_cle_d_idempotence_est_unique_par_portee() {
    String sql =
        "insert into idempotency_keys (scope, idempotency_key, request_hash, expires_at)"
            + " values ('decision.confirm', 'cle-1', 'hash', now())";
    jdbc.update(sql);

    assertThatThrownBy(() -> jdbc.update(sql)).isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void un_texte_libre_depasse_500_caracteres_est_refuse() {
    UUID simulation = insererSimulation();

    assertThatThrownBy(() ->
            jdbc.update(
                "insert into ai_jobs (simulation_id, student_id, input_text, status, attempts)"
                    + " values (?, 'etudiant', ?, 'QUEUED', 0)",
                simulation,
                "a".repeat(501)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  private UUID insererScenario() {
    return jdbc.queryForObject(
        "insert into scenarios (organization_id, owner_id, title, status, source)"
            + " values ('classe', 'prof', 'titre', 'BROUILLON', 'MANUAL') returning id",
        UUID.class);
  }

  private UUID insererVersion(UUID scenario, int numero) {
    return jdbc.queryForObject(
        "insert into scenario_versions (scenario_id, version_number, content, content_hash,"
            + " defaults_validated) values (?, ?, '{}', 'hash', true) returning id",
        UUID.class,
        scenario,
        numero);
  }

  private UUID insererSimulation() {
    UUID version = insererVersion(insererScenario(), 1);
    return jdbc.queryForObject(
        "insert into simulations (scenario_version_id, organization_id, student_id,"
            + " engine_version, seed, status, current_day, state_version)"
            + " values (?, 'classe', 'etudiant', '1', 42, 'IN_PROGRESS', 0, 0) returning id",
        UUID.class,
        version);
  }

  private void insererJour(UUID simulation, int jour) {
    jdbc.update(
        "insert into simulation_days (simulation_id, day_number, state, events)"
            + " values (?, ?, '{}', '[]')",
        simulation,
        jour);
  }
}
