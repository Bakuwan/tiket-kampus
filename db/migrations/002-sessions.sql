CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY,
    user_id integer REFERENCES users (id) ON DELETE CASCADE,
    csrf_token text NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
