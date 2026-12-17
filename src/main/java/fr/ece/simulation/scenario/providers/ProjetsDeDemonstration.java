package fr.ece.simulation.scenario.providers;

import fr.ece.simulation.scenario.services.ProjetPms;
import fr.ece.simulation.scenario.services.ProjetPms.Affectation;
import fr.ece.simulation.scenario.services.ProjetPms.Dependance;
import fr.ece.simulation.scenario.services.ProjetPms.Ressource;
import fr.ece.simulation.scenario.services.ProjetPms.WorkItem;
import fr.ece.simulation.scenario.services.SourceProjet;
import java.util.List;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * PMS simulé : un projet d'exemple qui couvre les cas de §11 (élément parent, dépendance SS,
 * dépendance avec décalage, ressource matérielle).
 */
@Component
@ConditionalOnProperty(name = "aspen.pms.mode", havingValue = "demo", matchIfMissing = true)
class ProjetsDeDemonstration implements SourceProjet {

  static final ProjetPms APPLICATION_MOBILE =
      new ProjetPms(
          "pms-demo-1",
          "Application mobile",
          30_000L,
          List.of(
              new WorkItem("lot-1", "Conception", null, 0),
              new WorkItem("wi-1", "Maquettes", "lot-1", 3),
              new WorkItem("wi-2", "Spécifications", "lot-1", 2.5),
              new WorkItem("lot-2", "Réalisation", null, 0),
              new WorkItem("wi-3", "Développement", "lot-2", 6),
              new WorkItem("wi-4", "Tests", "lot-2", 3),
              new WorkItem("wi-5", "Mise en ligne", "lot-2", 1)),
          List.of(
              new Dependance("wi-1", "wi-3", "FS", 0),
              new Dependance("wi-2", "wi-3", "FS", 0),
              new Dependance("wi-3", "wi-4", "FS", 0),
              new Dependance("wi-4", "wi-5", "FS", 2),
              new Dependance("wi-1", "wi-2", "SS", 0),
              new Dependance("lot-1", "lot-2", "FS", 0)),
          List.of(
              new Ressource("r-1", "Inès", "HUMAN", 320),
              new Ressource("r-2", "Karim", "HUMAN", 380),
              new Ressource("r-3", "Léa", "HUMAN", 300),
              new Ressource("r-4", "Serveur de test", "MATERIAL", 50)),
          List.of(
              new Affectation("r-1", "wi-1"),
              new Affectation("r-2", "wi-3"),
              new Affectation("r-3", "wi-4"),
              new Affectation("r-4", "wi-4")));

  @Override
  public List<ProjetPms.Resume> projets(String jeton) {
    return List.of(new ProjetPms.Resume(APPLICATION_MOBILE.id(), APPLICATION_MOBILE.nom()));
  }

  @Override
  public Optional<ProjetPms> projet(String id, String jeton) {
    return APPLICATION_MOBILE.id().equals(id) ? Optional.of(APPLICATION_MOBILE) : Optional.empty();
  }
}
