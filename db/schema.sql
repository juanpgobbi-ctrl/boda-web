-- D1 schema for the wedding RSVP. Create the database in the EU jurisdiction:
--   npx wrangler d1 create boda-rsvp --jurisdiction eu
-- Guest data lives only here, never in the git repository.

CREATE TABLE IF NOT EXISTS households (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,                 -- "Ana & Mihai", shown to the guest
  lang          TEXT    NOT NULL DEFAULT 'en' CHECK (lang IN ('en','es','ro','de')),  -- first language they see
  intro         TEXT,                             -- short personal note shown when they open their link
  link_version  INTEGER NOT NULL DEFAULT 1,       -- +1 = new personal link; the old one stops working
  side          TEXT    CHECK (side IN ('J','A','both')),
  grp           TEXT,                             -- AR / DE / RO / other
  plus_one_allowed INTEGER NOT NULL DEFAULT 0,      -- guest may add one partner
  inv_welcome   INTEGER NOT NULL DEFAULT 1,
  inv_wedding   INTEGER NOT NULL DEFAULT 1,
  inv_lunch     INTEGER NOT NULL DEFAULT 1,
  notes         TEXT,                             -- internal, never sent to the guest
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS people (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name          TEXT,
  is_child      INTEGER NOT NULL DEFAULT 0,
  age           INTEGER,                          -- children only
  is_plus_one   INTEGER NOT NULL DEFAULT 0,
  added_by_guest INTEGER NOT NULL DEFAULT 0,        -- 1 = +1 or child the guest added; the guest can only remove these
  att_welcome   INTEGER,                          -- NULL = no answer, 0 = no, 1 = yes
  att_wedding   INTEGER,
  att_lunch     INTEGER,
  menu          TEXT    CHECK (menu IN ('standard','vegetarian','vegan','kids')),
  diet          TEXT                              -- health data: minimal, deleted after the wedding
);
CREATE INDEX IF NOT EXISTS people_household ON people(household_id);
-- Guards against double submits: one guest-added partner per invitation, no guest-added name twice.
CREATE UNIQUE INDEX IF NOT EXISTS one_plus_one ON people(household_id) WHERE is_plus_one = 1 AND added_by_guest = 1;
CREATE UNIQUE INDEX IF NOT EXISTS guest_added_name ON people(household_id, name COLLATE NOCASE) WHERE added_by_guest = 1;

CREATE TABLE IF NOT EXISTS replies (
  household_id  INTEGER PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE,
  arrival       TEXT,
  departure     TEXT,
  staying       TEXT,
  need_help     INTEGER NOT NULL DEFAULT 0,
  shuttle       INTEGER NOT NULL DEFAULT 0,
  contact       TEXT,
  song          TEXT,
  message       TEXT,
  consent_at    TEXT    NOT NULL,
  first_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  changes       INTEGER NOT NULL DEFAULT 1
);

-- Each part of a reply can be sent once. The primary key is the lock: a second send of the same part fails.
-- Reopening a part from the admin page deletes its row here and leaves a mark in reopened_parts.
CREATE TABLE IF NOT EXISTS reply_parts (
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  part          TEXT    NOT NULL CHECK (part IN ('wedding','welcome','lunch','trip')),
  sent_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  mailed        INTEGER NOT NULL DEFAULT 0,       -- 1 = the notification email went out
  PRIMARY KEY (household_id, part)
);
CREATE TABLE IF NOT EXISTS reopened_parts (        -- reopened by us: can be sent again even after its deadline
  household_id  INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  part          TEXT    NOT NULL,
  PRIMARY KEY (household_id, part)
);

-- Failed link attempts for rate limiting. Only a salted hash of the IP is stored.
CREATE TABLE IF NOT EXISTS attempts (
  ip_hash TEXT    NOT NULL,
  ts      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_ip_ts ON attempts(ip_hash, ts);

-- Accommodation list, editable from the admin area.
CREATE TABLE IF NOT EXISTS stays (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL,
  area      TEXT,
  price     TEXT,
  url       TEXT,
  promo     TEXT,
  until     TEXT,
  distance  TEXT,
  note_en   TEXT, note_es TEXT, note_ro TEXT, note_de TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  sort      INTEGER NOT NULL DEFAULT 0
);
