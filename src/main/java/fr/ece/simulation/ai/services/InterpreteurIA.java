package fr.ece.simulation.ai.services;

/**
 * Port IA (CLAUDE.md §9) : traduit un texte libre en commande JSON typée, sans jamais modifier
 * l'état. La sortie est validée strictement par le backend. Si la demande ne correspond à aucune
 * commande applicable le lendemain, l'IA renvoie {@code {"type":"INCOMPRIS"}}.
 *
 * @throws fr.ece.simulation.shared.exceptions.ServiceIndisponibleException si l'IA ne répond pas
 */
public interface InterpreteurIA {

  String TYPE_INCOMPRIS = "INCOMPRIS";

  String interpreter(String texte, ContexteIA contexte);
}
