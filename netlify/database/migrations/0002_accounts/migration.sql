-- MINUTA — registered accounts (email + password) alongside guest demo sessions.

-- Password hashes use scrypt with a per-user random salt; plaintext passwords are never stored.
ALTER TABLE users ADD COLUMN password_hash text;
CREATE UNIQUE INDEX users_email_idx ON users (lower(email)) WHERE email IS NOT NULL;

-- Sign-up and login attempts, used to rate-limit by email address and client IP.
CREATE TABLE auth_attempts (
  id          bigserial PRIMARY KEY,
  key         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_key_idx ON auth_attempts (key, created_at);
