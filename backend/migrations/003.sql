ALTER TABLE vehicles ADD COLUMN lengthM REAL;
ALTER TABLE vehicles ADD COLUMN widthM REAL;
ALTER TABLE vehicles ADD COLUMN heightM REAL;
ALTER TABLE cargo ADD COLUMN pieceLength REAL;
ALTER TABLE cargo ADD COLUMN pieceWidth REAL;
ALTER TABLE cargo ADD COLUMN pieceHeight REAL;
ALTER TABLE cargo ADD COLUMN palletCount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cargo ADD COLUMN packaging TEXT NOT NULL DEFAULT '';
ALTER TABLE cargo ADD COLUMN unloadNotes TEXT NOT NULL DEFAULT '';
ALTER TABLE cargo ADD COLUMN negotiable INTEGER NOT NULL DEFAULT 1 CHECK(negotiable IN (0,1));
ALTER TABLE cargo ADD COLUMN closesAt TEXT;
ALTER TABLE offers ADD COLUMN lastProposerId INTEGER REFERENCES users;
ALTER TABLE offers ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE offers ADD COLUMN expiresAt TEXT;
ALTER TABLE offers ADD COLUMN expiredAt TEXT;
UPDATE offers SET lastProposerId=driverId;
CREATE TABLE offer_history(
 id INTEGER PRIMARY KEY, offerId INTEGER NOT NULL REFERENCES offers, actorId INTEGER REFERENCES users,
 action TEXT NOT NULL, amount INTEGER NOT NULL, revision INTEGER NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Legacy snapshots record only the known state at migration, never reconstruct missing revisions.
INSERT INTO offer_history(offerId,action,amount,revision) SELECT id,'legacy',amount,revision FROM offers;
CREATE INDEX history_offer ON offer_history(offerId,id);
CREATE INDEX pending_offer_expiry ON offers(expiresAt) WHERE status='pending';
CREATE TABLE cargo_templates(
 id INTEGER PRIMARY KEY,ownerId INTEGER NOT NULL REFERENCES users,title TEXT NOT NULL,fields TEXT NOT NULL,
 UNIQUE(ownerId,title)
);
CREATE TABLE market_searches(
 id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,title TEXT NOT NULL,query TEXT NOT NULL,
 origin TEXT NOT NULL,alerts INTEGER NOT NULL CHECK(alerts IN (0,1)),UNIQUE(userId,title)
);
CREATE TABLE market_alerts(
 searchId INTEGER NOT NULL REFERENCES market_searches ON DELETE CASCADE,
 cargoId INTEGER NOT NULL REFERENCES cargo ON DELETE CASCADE,PRIMARY KEY(searchId,cargoId)
);
DROP INDEX one_cargo_image;
CREATE INDEX cargo_gallery ON documents(cargoId,id) WHERE kind='cargo';
CREATE TABLE vehicle_listing_photos(vehicleId INTEGER PRIMARY KEY REFERENCES vehicles ON DELETE CASCADE,png BLOB NOT NULL,updatedAt TEXT NOT NULL);
