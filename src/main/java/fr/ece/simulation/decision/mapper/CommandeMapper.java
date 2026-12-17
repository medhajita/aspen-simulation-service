package fr.ece.simulation.decision.mapper;

import fr.ece.simulation.engine.Decision;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.jdbc.Json;
import java.util.List;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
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

  public ObjectNode versNoeud(Decision commande) {
    ObjectNode noeud = jsonMapper.createObjectNode();
    noeud.put("type", commande.type().name());
    noeud.setAll((ObjectNode) jsonMapper.valueToTree(commande));
    return noeud;
  }

  public Json versJson(Decision commande) {
    return Json.of(jsonMapper.writeValueAsString(versNoeud(commande)));
  }

  public JsonNode versNoeud(Json json) {
    return jsonMapper.readTree(json.valeur());
  }

  public Decision versCommande(Json json) {
    return versCommande(versNoeud(json));
  }

  /** Commande typée stricte : type inconnu ou champ invalide = 422. */
  public Decision versCommande(JsonNode source) {
    if (source == null || !source.isObject() || !source.hasNonNull("type")) {
      throw new DonneesInvalidesException(List.of("commande absente ou sans type"));
    }
    ObjectNode noeud = ((ObjectNode) source).deepCopy();
    String type = noeud.remove("type").asString();
    Class<? extends Decision> classe;
    try {
      classe =
          switch (Decision.Type.valueOf(type)) {
            case AFFECTER_PERSONNE -> Decision.AffecterPersonne.class;
            case AJOUTER_RENFORT -> Decision.AjouterRenfort.class;
            case DECALER_TACHE -> Decision.DecalerTache.class;
            case REDUIRE_PERIMETRE -> Decision.ReduirePerimetre.class;
            case HEURES_SUPPLEMENTAIRES -> Decision.HeuresSupplementaires.class;
            case DEMANDER_PROLONGATION -> Decision.DemanderProlongation.class;
          };
    } catch (IllegalArgumentException e) {
      throw new DonneesInvalidesException(List.of("type de commande inconnu : " + type));
    }
    try {
      return jsonMapper.treeToValue(noeud, classe);
    } catch (JacksonException e) {
      throw new DonneesInvalidesException(List.of("commande " + type + " invalide"));
    }
  }
}
