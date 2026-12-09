CREATE TABLE units (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE CHECK (btrim(name) <> '')
);

CREATE TABLE users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    unit_id integer NOT NULL REFERENCES units (id),
    name text NOT NULL CHECK (btrim(name) <> ''),
    email varchar(254) NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
    password_hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('member', 'admin'))
);

CREATE TABLE tickets (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_id integer NOT NULL REFERENCES users (id),
    title varchar(200) NOT NULL CHECK (btrim(title) <> ''),
    category varchar(100) NOT NULL CHECK (btrim(category) <> ''),
    location varchar(200) NOT NULL CHECK (btrim(location) <> ''),
    description varchar(5000) NOT NULL CHECK (btrim(description) <> ''),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX users_unit_id_idx ON users (unit_id);
CREATE INDEX tickets_reporter_created_idx ON tickets (reporter_id, created_at DESC, id DESC);
