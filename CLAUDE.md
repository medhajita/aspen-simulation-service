# ASPEN — Backend de simulation
 
Ce fichier est la référence pour Claude Code. Il décrit uniquement le backend du service de simulation. Si une décision n'est pas écrite ici, demande avant de la prendre.
 
## 1. Contexte
 
ASPEN est une plateforme web où un étudiant apprend la gestion de projet en jouant une simulation jour par jour. Il choisit parmi des décisions proposées, ou écrit une décision en texte libre. L'IA traduit seulement le texte en commande typée. Le backend valide, l'étudiant confirme, le moteur applique. La simulation peut être rejouée sans IA.
 
Projet académique, équipe de six. Contexte éducatif : ressources gratuites ou étudiantes uniquement.
 
## 2. Périmètre
 
Dans le périmètre : le service de simulation (ce dépôt).
 
Hors périmètre, ne pas toucher :
- le frontend (fait en dernier, plus tard) ;
- Keycloak, Identity Service, Security Service, PMS (travail d'une autre personne de l'équipe, intégration à la fin) ;
- toute conception de base de données autre que celle de ce fichier.
 
## 3. Stack
 
- Java 25 et Spring Boot (mêmes versions que les services Security et PMS de l'équipe, à vérifier dans leurs `pom.xml`).
- Spring Data JDBC (pas JPA). Les autres services utilisent JPA : aucun conflit, ce sont des services et des bases séparés. Ils ne communiquent que par REST et JSON.
- PostgreSQL = source de vérité. MongoDB = vues de lecture reconstructibles.
- Flyway pour toutes les migrations. Aucun schéma créé à la main.
- Spring AI et Ollama pour l'IA (voir section 9).
- Tests : JUnit, Testcontainers (PostgreSQL, MongoDB), ArchUnit.
- Documentation API : OpenAPI.
 
## 4. Architecture
 
Monolithe modulaire. Modules : `scenario`, `simulation`, `engine`, `decision`, `ai`, `projection`, `security`, `shared`.
 
- Package racine : `fr.ece.simulation`, un sous-package par module.
- Dans un module, reprendre les conventions de l'équipe : `controllers`, `dtos` (`request`, `response`), `entities`, `repository`, `mapper`, `services`, `providers`, enums partagés dans `shared`.
- Le module `engine` est du Java pur : aucune dépendance Spring, aucun accès base de données. Signature de référence :
  `EtatSimulation avancerUnJour(EtatSimulation etat, ContenuScenario scenario, List<Decision> decisions, long graine)`.
- Le moteur expose aussi `decisionsPossibles(etat, scenario)` en lecture seule (utilisé pour les suggestions ; le scénario porte les modèles de décision).
- Règles du moteur non fixées ici (unités, effets chiffrés, aléas, score) : voir `docs/moteur.md`.
- Les règles de dépendance entre modules sont vérifiées par ArchUnit (le test fait échouer la CI).
 
## 5. Règles du moteur (figées)
 
Ordre quotidien, toujours le même :
1. appliquer les décisions confirmées ;
2. tirer les aléas avec la graine ;
3. calculer qui peut travailler ;
4. faire avancer les tâches ;
5. calculer les coûts ;
6. mettre à jour les indicateurs ;
7. vérifier la fin ;
8. enregistrer l'état du jour.
 
Règles :
- Une personne travaille sur une seule tâche par jour. Une deuxième personne sur la même tâche ne donne que 0,5 jour.
- Le rôle de la personne doit correspondre au rôle requis par la tâche.
- Dépendances : fin puis début uniquement, strictes.
- Une personne affectée mais absente est quand même payée.
- Une affectation reste valable jusqu'à ce qu'elle soit changée.
- Toute décision confirmée s'applique le lendemain (jour suivant), jamais le jour même. Sinon l'IA renvoie `INCOMPRIS`.
- Aléas : générés par un PRNG propre au projet (SplitMix64), jamais `java.util.Random`. Cachés à l'étudiant jusqu'à leur arrivée.
- Fatigue : +1 par jour d'heures supplémentaires. À 3, risque d'absence de 50 % le lendemain. Non notée.
- Score sur 100 : délai 40, budget 25, qualité 20, satisfaction 15. Les pénalités sont des pourcentages de la durée du projet.
- `engine_version` est enregistré sur chaque simulation. Même version + même graine + mêmes décisions = même résultat.
 
Les six commandes (types fixes, écrits dans le code) :
1. `AffecterPersonne` : affecter une personne à une tâche.
2. `AjouterRenfort` : renfort externe, +1 personne pendant 3 jours (900 € dans l'exemple).
3. `DecalerTache` : décaler une tâche.
4. `ReduirePerimetre` : tâche plus courte d'1 jour, qualité en baisse.
5. `HeuresSupplementaires` : tâche accélérée (150 € dans l'exemple), fatigue.
6. `DemanderProlongation` : +2 jours de délai, satisfaction en baisse.
 
Le scénario ne crée pas de nouveaux types. Il choisit lesquels sont disponibles, avec leurs coûts, effets et conditions d'apparition (`ModeleDecision`).
 
## 6. Parcours d'une décision
 
Deux chemins, même résultat : une commande validée.
- Suggestion : le moteur génère la liste à partir des modèles du scénario. Le frontend renvoie la commande complète, le backend la revalide (pas d'identifiant de suggestion).
- Texte libre (500 caractères max) : `POST /ai/interpretations` répond `202` + `jobId`, le frontend interroge toutes les 2 s. L'IA renvoie un JSON typé, le backend valide.
 
Ensuite : création d'une `proposal` (expire après 10 minutes) → l'étudiant confirme → revalidation et courte transaction PostgreSQL → `decision` au statut `PENDING`. Une décision `PENDING` peut être annulée tant que le jour n'a pas avancé. Au passage du jour elle devient `APPLIED`.
 
Codes d'erreur : `409` version changée, `410` proposition expirée, `422` commande invalide, `429` quota IA dépassé, `503` IA indisponible. Écritures protégées par `Idempotency-Key` (24 h) et `If-Match`.
 
Le backend ne fait jamais confiance à l'IA : l'IA ne modifie jamais l'état directement.
 
## 7. Base de données PostgreSQL
 
Neuf tables, créées uniquement par Flyway (`V1__init.sql` puis suivantes). Identifiants en UUID. Les utilisateurs sont des textes (le `sub` du JWT), sans table `users` et sans clé étrangère vers les autres services. La classe est `organization_id` (texte).
 
- `scenarios` : id, organization_id, owner_id, title, status (`BROUILLON`, `PUBLIE`, `ARCHIVE`), source (`MANUAL`, `JSON`, `PMS`), source_project_id (optionnel).
- `scenario_versions` : id, scenario_id, version_number, content (JSONB immuable), content_hash, defaults_validated, published_at. Unique (scenario_id, version_number). Une version publiée ne change jamais : on crée une nouvelle version.
- `simulations` : id, scenario_version_id, organization_id, student_id, engine_version, seed, status, current_day, state_version, final_score (JSONB).
- `simulation_days` : id, simulation_id, day_number, state (JSONB, état complet du jour), events (JSONB). Unique (simulation_id, day_number).
- `proposals` : id, simulation_id, ai_job_id (optionnel), source (`SUGGESTED`, `FREE_TEXT`), original_text, command (JSONB), expected_state_version, status, expires_at.
- `decisions` : id, simulation_id, proposal_id (unique), command (JSONB), apply_on_day, status (`PENDING`, `APPLIED`, `CANCELLED`).
- `ai_jobs` : id, simulation_id, student_id, input_text, status, result (JSONB), attempts.
- `idempotency_keys` : id, scope, idempotency_key, request_hash, response (JSONB), expires_at. Unique (scope, idempotency_key).
- `outbox_events` : id, aggregate_type, aggregate_id, event_type, payload (JSONB), status.
 
Contenu du JSON de scénario : métadonnées (titre, objectif, budget), calendrier (durée, jours ouvrés), tâches (effort, rôle requis, dépendances), personnes (rôle, coût par jour), affectations initiales, aléas (type, probabilité, effet), modèles de décision, notation.
 
MongoDB : uniquement des vues reconstructibles (`simulation_dashboard`, `simulation_timeline`, `teacher_class_overview`, `scenario_stats`), alimentées de façon asynchrone par l'Outbox, idempotentes, avec vérification de version avant écriture. PostgreSQL ne dépend jamais de MongoDB.
 
## 8. API REST (`/api/v1`)
 
- Scénarios : `scenarios` (créer, lire, modifier, publier, archiver), `scenarios/import` (JSON), `scenarios/import-pms`, `pms/projects`.
- Simulations : `simulations` (démarrer, lire), `simulations/{id}/advance`, `days/{day}`, `score`, `replay`, `suggestions`.
- Décisions : `ai/interpretations` (202 + jobId, puis lecture du job), `simulations/{id}/proposals` (proposition depuis une suggestion), `proposals/{id}/confirm`, `simulations/{id}/decisions` (liste), `DELETE decisions/{id}`.
- Vues (lecture MongoDB) : `projections/simulations/{id}`, `projections/class-overview`, `projections/scenarios/{id}/stats`.
- Développement uniquement : `dev/jetons` (faux JWT des utilisateurs de test, absent en intégration).
 
Chaque endpoint a un contrôleur fin, des DTO de requête et de réponse, et est documenté dans OpenAPI.
 
## 9. IA
 
- Interface `InterpreteurIA` (port). Deux implémentations : `OllamaInterpreteur` et `IASimulee` (réponses prédéfinies, pour les développeurs sans GPU et pour la CI).
- Ollama reste local jusqu'à une autre version du projet. L'URL est configurable. Modèle principal Qwen3 8B, secours Qwen3 4B.
- Délais configurables : connexion 3 s, modèle principal 60 s, secours 30 s, traitement global 120 s, attente maximale en file 60 s (jusqu'à 180 s de bout en bout).
- Une seule inférence à la fois (file d'attente). Quota : 10 requêtes par heure et par étudiant, une seule requête IA active par étudiant.
- La sortie de l'IA est un JSON typé validé strictement. Toute sortie invalide donne `422`. Jamais de correction automatique qui contourne une règle.
 
## 10. Sécurité (intégration à la fin)
 
Chacun développe sa partie, on intègre à la fin et on règle les conflits. Donc :
- Interface `Autorisation` (port). Implémentation de développement : utilisateurs de test avec faux JWT. Implémentation d'intégration : appel au Security Service de l'équipe (`POST /api/v1/authorization/decisions`).
- Réponse `DENY`, erreur ou délai dépassé = refus (fail closed). Pas de cache de décision en V1.
- Le JWT de l'utilisateur est transmis tel quel, jamais de jeton de service.
- Portée : `ORGANIZATION`, avec la classe comme `scopeId`.
- Aucun nom de rôle dans notre code, seulement des permissions : `scenario.create|read|update|publish|archive|import`, `simulation.start|read|advance|replay`, `decision.create|confirm|cancel`, `ai.interpret`, `score.read`, `class.read`.
- Ne jamais lire, afficher ni copier de secrets des autres services.
 
## 11. Import depuis le PMS (intégration à la fin)
 
Interface `SourceProjet` (port). Implémentation de développement : un projet d'exemple. Règles d'import :
- uniquement les `work_item` feuilles ;
- uniquement les dépendances fin-début sans décalage, les autres sont rejetées avec un rapport ;
- uniquement les ressources de type HUMAN ;
- le PMS n'a pas de rôle ni de compétence : le rôle est « polyvalent » par défaut, l'enseignant le corrige après import ;
- les unités de durée et de coût sont à valider : supposer jours et coût par jour, l'enseignant confirme dans un aperçu ;
- les aléas, décisions et notation sont des valeurs par défaut marquées comme telles (`defaults_validated`), l'enseignant les confirme ;
- l'import est un instantané figé.
 
## 12. Configuration et hébergement
 
- PostgreSQL hébergé sur Neon, MongoDB sur Atlas (offres gratuites), une base ou branche de développement par personne.
- Identifiants uniquement dans des variables d'environnement. Jamais dans Git. Fournir un `.env.example` sans valeurs réelles.
- Le schéma ne vient que des migrations Flyway.
 
## 13. CI/CD (GitHub Actions)
 
À chaque push et pull request :
1. compilation et tests unitaires ;
2. tests ArchUnit (règles entre modules) ;
3. tests d'intégration avec Testcontainers (PostgreSQL, MongoDB jetables, jamais Neon ni Atlas) ;
4. migrations Flyway appliquées sur une base vide ;
5. test de rejeu : même scénario, même graine, mêmes décisions donnent le même résultat (test le plus important) ;
6. style du code (Spotless ou Checkstyle), détection de secrets (gitleaks), Dependabot.
 
L'IA n'est jamais lancée en CI : utiliser `IASimulee`.
 
Livraison : à la fusion sur `main`, construire l'image Docker et la publier sur GitHub Container Registry. Le déploiement reste manuel pour l'instant. Secrets via GitHub Secrets.
 
Règles d'équipe : `main` protégée, fusion uniquement par pull request avec CI verte et une relecture, une branche par fonctionnalité.
 
## 14. Ordre de travail conseillé
 
1. Squelette du projet, modules, ArchUnit, CI.
2. `V1__init.sql` et entités.
3. Moteur pur et test de rejeu.
4. Import de scénario JSON, versions et publication.
5. Démarrage d'une simulation et `advance`.
6. Suggestions, propositions, décisions, idempotence.
7. Port IA : `IASimulee` d'abord, puis Ollama.
8. Port d'autorisation de développement.
9. Outbox et vues MongoDB.
10. Import PMS simulé, puis intégration réelle à la fin.
 
## 15. Points ouverts (ne pas décider seul)
 
- Version exacte de Java, de Spring Boot et outil de build (Maven ou Gradle) : aligner sur les services de l'équipe.
- Où héberger le backend (crédits étudiants).
- Cinq questions pour l'intégration avec la partie sécurité : comment un JWT normal obtient l'autorité `security.decision.evaluate` ; les audiences (`security-service` et un client `simulation-service`) ; les unités de durée et de coût du PMS ; le chemin exact de l'API des membres d'organisation et ses rôles ; qui ajoute nos permissions au catalogue du Security Service.
- Liste finale des valeurs par défaut de notation et des aléas importés du PMS.
 
## 16. Règles de travail pour Claude Code
 
- Petits commits, une fonctionnalité à la fois, tests avec chaque changement.
- Ne pas ajouter de frontend. Ne pas modifier les décisions de ce fichier sans demander.
- Ne jamais écrire de secret dans le code, les tests ou les logs.
- Si une règle de ce fichier semble incohérente ou impossible, le signaler au lieu de la contourner.
 
