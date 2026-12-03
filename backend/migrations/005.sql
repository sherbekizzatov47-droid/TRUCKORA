CREATE TABLE assistant_threads (
 id INTEGER PRIMARY KEY,
 userId INTEGER NOT NULL REFERENCES users(id),
 title TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX assistant_threads_by_user ON assistant_threads(userId,updatedAt DESC,id DESC);
CREATE TABLE assistant_turns (
 id INTEGER PRIMARY KEY,
 threadId INTEGER NOT NULL REFERENCES assistant_threads(id) ON DELETE CASCADE,
 question TEXT NOT NULL,
 tool TEXT NOT NULL,
 arguments TEXT NOT NULL,
 answer TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX assistant_turns_by_thread ON assistant_turns(threadId,id);
CREATE TABLE assistant_actions (
 id INTEGER PRIMARY KEY,
 turnId INTEGER NOT NULL UNIQUE REFERENCES assistant_turns(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('draftCargo','draftOffer')),
 payload TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','confirmed','cancelled')),
 resultId INTEGER,
 decidedAt TEXT
);
CREATE TABLE assistant_offer_drafts (
 id INTEGER PRIMARY KEY,
 authorId INTEGER NOT NULL REFERENCES users(id),
 cargoId INTEGER NOT NULL REFERENCES cargo(id) ON DELETE CASCADE,
 tripId INTEGER NOT NULL REFERENCES trips(id),
 amount INTEGER NOT NULL CHECK(amount>0),
 body TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE search_history (
 id INTEGER PRIMARY KEY,
 userId INTEGER NOT NULL REFERENCES users(id),
 phrase TEXT NOT NULL,
 UNIQUE(userId,phrase)
);
CREATE INDEX search_history_by_user ON search_history(userId,id DESC);
CREATE TABLE assistant_translations (
 id INTEGER PRIMARY KEY,
 userId INTEGER NOT NULL REFERENCES users,
 source TEXT NOT NULL,
 language TEXT NOT NULL CHECK(language IN ('uz','ru','en')),
 translated TEXT NOT NULL,
 origin TEXT NOT NULL CHECK(origin IN ('manual','openai','anthropic','gemini','local')),
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX assistant_translations_by_user ON assistant_translations(userId,id DESC);
