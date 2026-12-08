-- MINUTA — initial relational schema for Netlify Database (PostgreSQL).
-- Applied automatically by Netlify on deploy; locally via `netlify database migrations apply`
-- (or `npm run db:migrate` against any Postgres given in NETLIFY_DB_URL).


-- Accounts --------------------------------------------------------------------------------

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name  text NOT NULL DEFAULT 'Guest',
  email         text,
  is_guest      boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspaces (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  is_demo         boolean NOT NULL DEFAULT false,
  created_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  last_active_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspace_members (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role          text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX workspace_members_user_idx ON workspace_members (user_id);

-- Workspace entities ---------------------------------------------------------------------

-- People who take part in meetings (participants / commitment owners).
CREATE TABLE people (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  email         text,
  title         text,
  color         text NOT NULL DEFAULT '#6366f1',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX people_workspace_name_idx ON people (workspace_id, lower(name));

CREATE TABLE projects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  description   text,
  color         text NOT NULL DEFAULT '#0ea5e9',
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'done')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX projects_workspace_name_idx ON projects (workspace_id, lower(name));

CREATE TABLE meetings (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id          uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  project_id            uuid REFERENCES projects(id) ON DELETE SET NULL,
  title                 text NOT NULL,
  meeting_type          text NOT NULL DEFAULT 'general',
  occurred_at           timestamptz NOT NULL DEFAULT now(),
  duration_minutes      integer,
  source                text NOT NULL DEFAULT 'transcript' CHECK (source IN ('transcript', 'audio', 'sample')),
  summary               text,
  topics                jsonb NOT NULL DEFAULT '[]'::jsonb,
  unresolved_questions  jsonb NOT NULL DEFAULT '[]'::jsonb,
  analysis_status       text NOT NULL DEFAULT 'pending' CHECK (analysis_status IN ('pending', 'analyzed', 'failed')),
  ai_model              text,
  is_sample             boolean NOT NULL DEFAULT false,
  draft_analysis        jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  search                tsvector GENERATED ALWAYS AS (
                          to_tsvector('english', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(topics::text, ''))
                        ) STORED
);
CREATE INDEX meetings_workspace_time_idx ON meetings (workspace_id, occurred_at DESC);
CREATE INDEX meetings_project_idx ON meetings (project_id);
CREATE INDEX meetings_search_idx ON meetings USING gin (search);

CREATE TABLE meeting_participants (
  meeting_id  uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  person_id   uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (meeting_id, person_id)
);
CREATE INDEX meeting_participants_person_idx ON meeting_participants (person_id);

CREATE TABLE transcripts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id      uuid NOT NULL UNIQUE REFERENCES meetings(id) ON DELETE CASCADE,
  content         text NOT NULL,
  format          text NOT NULL DEFAULT 'plain',
  word_count      integer NOT NULL DEFAULT 0,
  audio_filename  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  search          tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED
);
CREATE INDEX transcripts_search_idx ON transcripts USING gin (search);

CREATE TABLE decisions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  meeting_id           uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  project_id           uuid REFERENCES projects(id) ON DELETE SET NULL,
  title                text NOT NULL,
  explanation          text,
  status               text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revisited', 'superseded', 'reversed')),
  involved_person_ids  uuid[] NOT NULL DEFAULT '{}',
  decided_on           date NOT NULL DEFAULT current_date,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  search               tsvector GENERATED ALWAYS AS (
                         to_tsvector('english', coalesce(title, '') || ' ' || coalesce(explanation, ''))
                       ) STORED
);
CREATE INDEX decisions_workspace_idx ON decisions (workspace_id, decided_on DESC);
CREATE INDEX decisions_meeting_idx ON decisions (meeting_id);
CREATE INDEX decisions_search_idx ON decisions USING gin (search);

-- Commitment Intelligence: a commitment is a promise a person made in a meeting.
-- "overdue" is derived (open + due_date in the past), never stored, so it is always current.
CREATE TABLE commitments (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id            uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  meeting_id              uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  project_id              uuid REFERENCES projects(id) ON DELETE SET NULL,
  decision_id             uuid REFERENCES decisions(id) ON DELETE SET NULL,
  owner_person_id         uuid REFERENCES people(id) ON DELETE SET NULL,
  previous_commitment_id  uuid REFERENCES commitments(id) ON DELETE SET NULL,
  original_statement      text NOT NULL,
  normalized              text NOT NULL,
  due_date                date,
  due_text                text,
  status                  text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'fulfilled', 'abandoned')),
  completion_evidence     text,
  completed_at            timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  search                  tsvector GENERATED ALWAYS AS (
                            to_tsvector('english', coalesce(normalized, '') || ' ' || coalesce(original_statement, ''))
                          ) STORED
);
CREATE INDEX commitments_workspace_status_idx ON commitments (workspace_id, status, due_date);
CREATE INDEX commitments_owner_idx ON commitments (owner_person_id);
CREATE INDEX commitments_meeting_idx ON commitments (meeting_id);
CREATE INDEX commitments_previous_idx ON commitments (previous_commitment_id);
CREATE INDEX commitments_search_idx ON commitments USING gin (search);

-- Every time a commitment is raised again in a later meeting (follow-up, repeat, progress,
-- deadline change, fulfilment) we record where and what was said. This is the cross-meeting memory.
CREATE TABLE commitment_mentions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commitment_id  uuid NOT NULL REFERENCES commitments(id) ON DELETE CASCADE,
  meeting_id     uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('origin', 'follow_up', 'repeated', 'progress', 'deadline_changed', 'fulfilled', 'blocked')),
  statement      text,
  previous_due_date  date,
  new_due_date       date,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX commitment_mentions_commitment_idx ON commitment_mentions (commitment_id);
CREATE INDEX commitment_mentions_meeting_idx ON commitment_mentions (meeting_id);

CREATE TABLE tasks (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  meeting_id       uuid REFERENCES meetings(id) ON DELETE SET NULL,
  commitment_id    uuid REFERENCES commitments(id) ON DELETE SET NULL,
  project_id       uuid REFERENCES projects(id) ON DELETE SET NULL,
  owner_person_id  uuid REFERENCES people(id) ON DELETE SET NULL,
  title            text NOT NULL,
  description      text,
  due_date         date,
  priority         text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status           text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
  completed_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_workspace_status_idx ON tasks (workspace_id, status, due_date);
CREATE INDEX tasks_commitment_idx ON tasks (commitment_id);
CREATE INDEX tasks_meeting_idx ON tasks (meeting_id);

-- AI output that is worth keeping: daily briefings, pre-meeting briefings, pattern observations.
CREATE TABLE ai_insights (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('daily_briefing', 'meeting_briefing', 'pattern')),
  title         text NOT NULL,
  body          jsonb NOT NULL,
  model         text,
  input_hash    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_insights_workspace_kind_idx ON ai_insights (workspace_id, kind, created_at DESC);

CREATE TABLE assistant_conversations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title         text NOT NULL DEFAULT 'New conversation',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_conversations_workspace_idx ON assistant_conversations (workspace_id, updated_at DESC);

CREATE TABLE assistant_messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('user', 'assistant')),
  content          text NOT NULL,
  sources          jsonb NOT NULL DEFAULT '[]'::jsonb,
  model            text,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_messages_conversation_idx ON assistant_messages (conversation_id, created_at);

CREATE TABLE activity_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor         text NOT NULL DEFAULT 'user' CHECK (actor IN ('user', 'ai', 'system')),
  action        text NOT NULL,
  entity_type   text NOT NULL,
  entity_id     uuid,
  summary       text NOT NULL,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_workspace_idx ON activity_logs (workspace_id, created_at DESC);
CREATE INDEX activity_logs_entity_idx ON activity_logs (entity_type, entity_id);

-- Browser sessions. Only a SHA-256 hash of the cookie token is stored.
CREATE TABLE sessions (
  token_hash    text PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
