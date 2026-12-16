package fr.ece.simulation;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTag;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

/**
 * Règles d'architecture du monolithe modulaire (CLAUDE.md, sections 3, 4, 5, 7 et 9).
 *
 * <p>Ces règles font échouer la CI. Ne pas les assouplir sans décision de l'équipe.
 */
@ArchTag("architecture")
@AnalyzeClasses(
    packages = ArchitectureTest.RACINE,
    importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

  static final String RACINE = "fr.ece.simulation";

  private static final String ENGINE = RACINE + ".engine..";
  private static final String SHARED = RACINE + ".shared..";
  private static final String AI = RACINE + ".ai..";
  private static final String PROJECTION = RACINE + ".projection..";

  // --- Section 4 : le moteur est du Java pur -------------------------------------------------

  /** Le moteur ne dépend que du JDK, de lui-même et de {@code shared}. */
  @ArchTest
  static final ArchRule engine_est_du_java_pur =
      classes()
          .that()
          .resideInAPackage(ENGINE)
          .should()
          .onlyDependOnClassesThat()
          .resideInAnyPackage("java..", ENGINE, SHARED)
          .because("le module engine est du Java pur (CLAUDE.md §4)");

  /** Même indirectement (par exemple via {@code shared}), le moteur n'atteint jamais Spring. */
  @ArchTest
  static final ArchRule engine_ne_depend_pas_de_spring_meme_indirectement =
      noClasses()
          .that()
          .resideInAPackage(ENGINE)
          .should()
          .transitivelyDependOnClassesThat()
          .resideInAnyPackage("org.springframework..")
          .because("le module engine n'a aucune dépendance Spring (CLAUDE.md §4)");

  /** Aucun accès base de données dans le moteur, même indirect. */
  @ArchTest
  static final ArchRule engine_n_accede_pas_aux_bases =
      noClasses()
          .that()
          .resideInAPackage(ENGINE)
          .should()
          .transitivelyDependOnClassesThat()
          .resideInAnyPackage(
              "java.sql..",
              "javax.sql..",
              "org.postgresql..",
              "org.flywaydb..",
              "com.mongodb..",
              "org.bson..")
          .because("le module engine n'accède à aucune base de données (CLAUDE.md §4)");

  // --- Section 5 : aléas déterministes (SplitMix64 propre au projet) -------------------------

  @ArchTest
  static final ArchRule engine_n_utilise_pas_les_generateurs_du_jdk =
      noClasses()
          .that()
          .resideInAPackage(ENGINE)
          .should()
          .dependOnClassesThat()
          .areAssignableTo(java.util.Random.class)
          .orShould()
          .dependOnClassesThat()
          .areAssignableTo(java.util.random.RandomGenerator.class)
          .orShould()
          .callMethod(Math.class, "random")
          .orShould()
          .callMethod(StrictMath.class, "random")
          .because(
              "les aléas utilisent le PRNG SplitMix64 du projet, jamais java.util.Random"
                  + " (CLAUDE.md §5)");

  // --- Section 4 : dépendances entre modules -------------------------------------------------

  /** {@code shared} est une feuille : il ne dépend d'aucun autre module. */
  @ArchTest
  static final ArchRule shared_ne_depend_d_aucun_module =
      classes()
          .that()
          .resideInAPackage(SHARED)
          .should()
          .onlyDependOnClassesThat()
          .resideOutsideOfPackages(
              RACINE + ".scenario..",
              RACINE + ".simulation..",
              RACINE + ".engine..",
              RACINE + ".decision..",
              AI,
              PROJECTION,
              RACINE + ".security..")
          .because("shared ne contient que des éléments communs (CLAUDE.md §4)");

  /** Les modules ne forment pas de cycle de dépendances. */
  @ArchTest
  static final ArchRule modules_sans_cycle =
      slices().matching(RACINE + ".(*)..").should().beFreeOfCycles();

  // --- Section 3 et 7 : persistance -----------------------------------------------------------

  @ArchTest
  static final ArchRule pas_de_jpa =
      noClasses()
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("jakarta.persistence..", "javax.persistence..", "org.hibernate..")
          .because("le service utilise Spring Data JDBC, pas JPA (CLAUDE.md §3)");

  /** MongoDB ne sert qu'aux vues de lecture : seul le module projection y accède. */
  @ArchTest
  static final ArchRule mongodb_uniquement_dans_projection =
      noClasses()
          .that()
          .resideOutsideOfPackage(PROJECTION)
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("org.springframework.data.mongodb..", "com.mongodb..", "org.bson..")
          .because("PostgreSQL ne dépend jamais de MongoDB (CLAUDE.md §7)");

  // --- Section 9 : l'IA ne modifie jamais l'état ----------------------------------------------

  @ArchTest
  static final ArchRule ai_n_accede_pas_aux_repositories_des_autres_modules =
      noClasses()
          .that()
          .resideInAPackage(AI)
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              RACINE + ".scenario.repository..",
              RACINE + ".simulation.repository..",
              RACINE + ".decision.repository..",
              RACINE + ".projection.repository..")
          .because("l'IA ne modifie jamais l'état directement (CLAUDE.md §6 et §9)");
}
