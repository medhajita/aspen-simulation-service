-- Schéma initial du service de simulation (CLAUDE.md §7).
-- Neuf tables. Identifiants UUID générés par la base. Utilisateurs = texte (sub du JWT),
-- sans clé étrangère vers les autres services. Statuts en texte + CHECK. Pas de cascade.

-- Scénarios -----------------------------------------------------------------------------------

CREATE TABLE scenarios (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   TEXT        NOT NULL,
    owner_id          TEXT        NOT NULL,
    title             TEXT        NOT NULL,
    status            TEXT        NOT NULL CHECK (status IN ('BROUILLON', 'PUBLIE', 'ARCHIVE')),
    source            TEXT        NOT NULL CHECK (source IN ('MANUAL', 'JSON', 'PMS')),
    source_project_id TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE scenario_versions (
    id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id        UUID        NOT NULL REFERENCES scenarios (id),
    version_number     INTEGER     NOT NULL,
    content            JSONB       NOT NULL,
    content_hash       TEXT        NOT NULL,
    defaults_validated BOOLEAN     NOT NULL,
    published_at       TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_scenario_versions_scenario_version UNIQUE (scenario_id, version_number)
);

-- Simulations ---------------------------------------------------------------------------------

CREATE TABLE simulations (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id UUID        NOT NULL REFERENCES scenario_versions (id),
    organization_id     TEXT        NOT NULL,
    student_id          TEXT        NOT NULL,
    engine_version      TEXT        NOT NULL,
    seed                BIGINT      NOT NULL,
    status              TEXT        NOT NULL CHECK (status IN ('IN_PROGRESS', 'FINISHED')),
    current_day         INTEGER     NOT NULL,
    state_version       BIGINT      NOT NULL,
    final_score         JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE simulation_days (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    simulation_id UUID        NOT NULL REFERENCES simulations (id),
    day_number    INTEGER     NOT NULL,
    state         JSONB       NOT NULL,
    events        JSONB       NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_simulation_days_simulation_day UNIQUE (simulation_id, day_number)
);

-- IA ------------------------------------------------------------------------------------------

CREATE TABLE ai_jobs (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    simulation_id UUID        NOT NULL REFERENCES simulations (id),
    student_id    TEXT        NOT NULL,
    input_text    TEXT        NOT NULL CHECK (char_length(input_text) <= 500),
    status        TEXT        NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED')),
    result        JSONB,
    attempts      INTEGER     NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Décisions -----------------------------------------------------------------------------------

CREATE TABLE proposals (
    id                     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    simulation_id          UUID        NOT NULL REFERENCES simulations (id),
    ai_job_id              UUID        REFERENCES ai_jobs (id),
    source                 TEXT        NOT NULL CHECK (source IN ('SUGGESTED', 'FREE_TEXT')),
    original_text          TEXT        CHECK (char_length(original_text) <= 500),
    command                JSONB       NOT NULL,
    expected_state_version BIGINT      NOT NULL,
    status                 TEXT        NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'EXPIRED')),
    expires_at             TIMESTAMPTZ NOT NULL,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE decisions (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    simulation_id UUID        NOT NULL REFERENCES simulations (id),
    proposal_id   UUID        NOT NULL REFERENCES proposals (id),
    command       JSONB       NOT NULL,
    apply_on_day  INTEGER     NOT NULL,
    status        TEXT        NOT NULL CHECK (status IN ('PENDING', 'APPLIED', 'CANCELLED')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_decisions_proposal UNIQUE (proposal_id)
);

-- Technique : idempotence et outbox -----------------------------------------------------------

CREATE TABLE idempotency_keys (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    scope           TEXT        NOT NULL,
    idempotency_key TEXT        NOT NULL,
    request_hash    TEXT        NOT NULL,
    response        JSONB,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_idempotency_keys_scope_key UNIQUE (scope, idempotency_key)
);

CREATE TABLE outbox_events (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_type TEXT        NOT NULL,
    aggregate_id   UUID        NOT NULL,
    event_type     TEXT        NOT NULL,
    payload        JSONB       NOT NULL,
    status         TEXT        NOT NULL CHECK (status IN ('PENDING', 'PUBLISHED', 'FAILED')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
