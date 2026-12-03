ALTER TABLE sessions ADD COLUMN device TEXT NOT NULL DEFAULT '';
ALTER TABLE sessions ADD COLUMN createdAt INTEGER;
ALTER TABLE sessions ADD COLUMN sessionId TEXT;
UPDATE sessions SET sessionId=lower(hex(randomblob(16))) WHERE sessionId IS NULL;
CREATE UNIQUE INDEX sessions_public_id ON sessions(sessionId);
CREATE TABLE identity_factors (
 userId INTEGER PRIMARY KEY REFERENCES users, secret TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0 CHECK(active IN(0,1)),
 validAfterCounter INTEGER NOT NULL DEFAULT -1, requestedAt INTEGER NOT NULL
);
CREATE TABLE factor_recovery (
 userId INTEGER NOT NULL REFERENCES users, digest TEXT NOT NULL, PRIMARY KEY(userId,digest)
);
CREATE TABLE preferences (
 userId INTEGER PRIMARY KEY REFERENCES users, chat INTEGER NOT NULL DEFAULT 1 CHECK(chat IN(0,1)),
 market INTEGER NOT NULL DEFAULT 1 CHECK(market IN(0,1)), operations INTEGER NOT NULL DEFAULT 1 CHECK(operations IN(0,1))
);
ALTER TABLE messages ADD COLUMN replyTo INTEGER REFERENCES messages(id);
ALTER TABLE messages ADD COLUMN deliveredAt TEXT;
ALTER TABLE messages ADD COLUMN readAt TEXT;
CREATE TABLE chat_files (
 messageId INTEGER PRIMARY KEY REFERENCES messages(id), kind TEXT NOT NULL CHECK(kind IN('png','pdf')),
 name TEXT NOT NULL, content BLOB NOT NULL
);
CREATE TABLE pickup_images (bookingId INTEGER PRIMARY KEY REFERENCES bookings, driverId INTEGER NOT NULL REFERENCES users, content BLOB NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE ticket_notes (id INTEGER PRIMARY KEY, ticketId INTEGER NOT NULL REFERENCES tickets, authorId INTEGER NOT NULL REFERENCES users, body TEXT NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE platform_roles (userId INTEGER PRIMARY KEY REFERENCES users, permission TEXT NOT NULL CHECK(permission IN('support','regional')),region TEXT);
CREATE INDEX user_audit ON audit(userId,id);
CREATE INDEX scoped_ticket ON tickets(userId,id);
CREATE INDEX booking_status ON bookings(status,id);
