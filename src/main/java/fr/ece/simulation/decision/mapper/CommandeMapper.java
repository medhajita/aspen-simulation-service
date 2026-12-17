package fr.ece.simulation.decision.mapper;

import fr.ece.simulation.engine.Decision;
import fr.ece.simulation.shared.jdbc.Json;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Format JSON d'une commande : les champs du record plus {@code type}, par exemple {@code
 * {"type":"AFFECTER_PERSONNE","personneId":"bob","tacheId":"B"}}. Le moteur reste sans annotation
 * Jackson.
 */
@Component
public class CommandeMapper {

  private final JsonMapper jsonMapper;

  public CommandeMapper(JsonMapper jsonMapper) {
    this.jsonMapper = jsonMapper;
  }

  public Json versJson(Decision commande) {
    ObjectNode noeud = jsonMapper.valueToTree(commande);
    noeud.put("type", commande.type().name());
    return Json.of(jsonMapper.writeValueAsString(noeud));
  }

  public Decision versCommande(Json json) {
    ObjectNode noeud = (ObjectNode) jsonMapper.readTree(json.valeur());
    Decision.Type type = Decision.Type.valueOf(noeud.remove("type").asString());
    Class<? extends Decision> classe =
        switch (type) {
          case AFFECTER_PERSONNE -> Decision.AffecterPersonne.class;
          case AJOUTER_RENFORT -> Decision.AjouterRenfort.class;
          case DECALER_TACHE -> Decision.DecalerTache.class;
          case REDUIRE_PERIMETRE -> Decision.ReduirePerimetre.class;
          case HEURES_SUPPLEMENTAIRES -> Decision.HeuresSupplementaires.class;
          case DEMANDER_PROLONGATION -> Decision.DemanderProlongation.class;
        };
    return jsonMapper.treeToValue(noeud, classe);
  }
}
