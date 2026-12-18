package fr.ece.security;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;

/**
 * Classes d'un enseignant et comptes étudiants. Le jeton de l'utilisateur est transmis tel quel :
 * {@code class.read} pour lire, {@code class.manage} pour créer, toujours dans sa propre
 * organisation, et seulement sur les classes que l'enseignant gère.
 */
@RestController
@RequestMapping("/api/v1/organizations/{organisation}")
class ClassesController {

  private static final Logger LOG = LoggerFactory.getLogger(ClassesController.class);

  record NouvelleClasse(String nom) {}

  record ModifEtudiant(String email, String classe, String motDePasse) {}

  record NouvelEtudiant(String username, String email, String motDePasse, String classe) {}

  private final JwtDecoder decodeur;
  private final PolitiqueAcces politique;
  private final AnnuaireKeycloak annuaire;

  ClassesController(JwtDecoder decodeur, PolitiqueAcces politique, AnnuaireKeycloak annuaire) {
    this.decodeur = decodeur;
    this.politique = politique;
    this.annuaire = annuaire;
  }

  @GetMapping("/classes")
  List<String> classes(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation) {
    Jwt jwt = appelant(entete, organisation, "class.read");
    return appel(() -> annuaire.classesDe(jwt.getSubject()));
  }

  @PostMapping("/classes")
  List<String> creerClasse(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @RequestBody NouvelleClasse requete) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    String nom = requete.nom() == null ? "" : requete.nom().trim();
    if (nom.isEmpty() || nom.length() > 60) {
      throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "nom de classe invalide");
    }
    return appel(() -> annuaire.ajouterClasse(jwt.getSubject(), nom));
  }

  @GetMapping("/members")
  List<AnnuaireKeycloak.Membre> etudiants(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation) {
    Jwt jwt = appelant(entete, organisation, "class.read");
    return appel(
        () -> annuaire.etudiants(organisation, annuaire.classesDe(jwt.getSubject())));
  }

  @PostMapping("/members")
  AnnuaireKeycloak.Membre creerEtudiant(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @RequestBody NouvelEtudiant requete) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    if (vide(requete.username())
        || vide(requete.email())
        || vide(requete.classe())
        || requete.motDePasse() == null
        || requete.motDePasse().length() < 8) {
      throw new ResponseStatusException(
          HttpStatus.UNPROCESSABLE_CONTENT,
          "identifiant, email, classe et mot de passe (8 caractères minimum) sont obligatoires");
    }
    return appel(
        () -> {
          if (!annuaire.classesDe(jwt.getSubject()).contains(requete.classe())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "classe non gérée");
          }
          try {
            return annuaire.creerEtudiant(
                organisation,
                requete.classe(),
                requete.username().trim(),
                requete.email().trim(),
                requete.motDePasse());
          } catch (HttpClientErrorException.Conflict e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "identifiant ou email déjà utilisé");
          } catch (HttpClientErrorException.BadRequest e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "compte refusé : données invalides");
          }
        });
  }

  @PutMapping("/classes/{nom}")
  List<String> renommerClasse(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @PathVariable String nom,
      @RequestBody NouvelleClasse requete) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    String nouveau = requete.nom() == null ? "" : requete.nom().trim();
    if (nouveau.isEmpty() || nouveau.length() > 60) {
      throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "nom de classe invalide");
    }
    return appel(
        () -> {
          List<String> classes = annuaire.classesDe(jwt.getSubject());
          if (!classes.contains(nom)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "classe inconnue");
          }
          if (!nouveau.equals(nom) && classes.contains(nouveau)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "cette classe existe déjà");
          }
          return annuaire.renommerClasse(jwt.getSubject(), organisation, nom, nouveau);
        });
  }

  @DeleteMapping("/classes/{nom}")
  List<String> supprimerClasse(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @PathVariable String nom) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    return appel(
        () -> {
          if (!annuaire.classesDe(jwt.getSubject()).contains(nom)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "classe inconnue");
          }
          if (!annuaire.etudiants(organisation, List.of(nom)).isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "la classe contient des étudiants : déplace-les ou supprime-les d'abord");
          }
          return annuaire.supprimerClasse(jwt.getSubject(), nom);
        });
  }

  @PutMapping("/members/{id}")
  AnnuaireKeycloak.Membre modifierEtudiant(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @PathVariable String id,
      @RequestBody ModifEtudiant requete) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    if ((requete.email() != null && requete.email().isBlank())
        || (requete.classe() != null && requete.classe().isBlank())
        || (requete.motDePasse() != null && requete.motDePasse().length() < 8)) {
      throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "données invalides");
    }
    return appel(
        () -> {
          List<String> classes = annuaire.classesDe(jwt.getSubject());
          if (annuaire.etudiant(organisation, id, classes) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "étudiant inconnu");
          }
          if (requete.classe() != null && !classes.contains(requete.classe())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "classe non gérée");
          }
          try {
            return annuaire.modifierEtudiant(
                id,
                requete.email() == null ? null : requete.email().trim(),
                requete.classe(),
                requete.motDePasse());
          } catch (HttpClientErrorException.Conflict e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email déjà utilisé");
          } catch (HttpClientErrorException.BadRequest e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "données invalides");
          }
        });
  }

  @DeleteMapping("/members/{id}")
  @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.NO_CONTENT)
  void supprimerEtudiant(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation,
      @PathVariable String id) {
    Jwt jwt = appelant(entete, organisation, "class.manage");
    appel(
        () -> {
          if (annuaire.etudiant(organisation, id, annuaire.classesDe(jwt.getSubject())) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "étudiant inconnu");
          }
          annuaire.supprimerEtudiant(id);
          return null;
        });
  }

  // --- Interne ---------------------------------------------------------------------------

  private static boolean vide(String s) {
    return s == null || s.isBlank();
  }

  /** Jeton valide (401) et permission dans sa propre organisation (403). */
  private Jwt appelant(String entete, String organisation, String permission) {
    if (entete == null || !entete.startsWith("Bearer ")) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    Jwt jwt;
    try {
      jwt = decodeur.decode(entete.substring("Bearer ".length()).trim());
    } catch (JwtException e) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    if (!politique.autorise(
        roles(jwt), jwt.getClaimAsString("organization_id"), permission, "ORGANIZATION", organisation)) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    if (!annuaire.configure()) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return jwt;
  }

  private <T> T appel(java.util.function.Supplier<T> action) {
    try {
      return action.get();
    } catch (ResponseStatusException e) {
      throw e;
    } catch (RuntimeException e) {
      LOG.warn("annuaire indisponible : {}", e.getMessage());
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  @SuppressWarnings("unchecked")
  private static List<String> roles(Jwt jwt) {
    Object acces = jwt.getClaim("realm_access");
    if (acces instanceof Map<?, ?> m && m.get("roles") instanceof List<?> r) {
      return (List<String>) r;
    }
    return List.of();
  }
}
