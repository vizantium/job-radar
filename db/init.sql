CREATE TABLE IF NOT EXISTS jobs
(
    vacancy_id    text PRIMARY KEY,
    url           text        NOT NULL,
    title         text        NOT NULL,
    first_seen_at timestamptz NOT NULL DEFAULT NOW(),
    last_seen_at  timestamptz NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS subscribers
(
    chat_id       bigint      PRIMARY KEY,
    active        boolean     NOT NULL DEFAULT TRUE,
    username      text        NULL,
    first_name    text        NOT NULL,
    subscribed_at timestamptz NOT NULL DEFAULT NOW(),
    unsubscribed_at timestamptz NULL
);
CREATE TABLE IF NOT EXISTS deliveries
(
    chat_id     bigint        NOT NULL REFERENCES subscribers (chat_id),
    vacancy_id  text          NOT NULL REFERENCES jobs (vacancy_id),
    sent_at     timestamptz   NOT NULL DEFAULT NOW(),
    PRIMARY KEY (chat_id, vacancy_id)
);