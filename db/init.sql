CREATE TABLE IF NOT EXISTS jobs
(
    vacancy_id    text PRIMARY KEY,
    url           text        NOT NULL,
    title         text        NOT NULL,
    first_seen_at timestamptz NOT NULL DEFAULT NOW(),
    last_seen_at  timestamptz NOT NULL DEFAULT NOW(),
    sent_at       timestamptz
);