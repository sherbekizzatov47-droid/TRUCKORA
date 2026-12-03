CREATE TABLE documents (
 id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users,
 kind TEXT NOT NULL CHECK(kind IN ('identity','vehicle','delivery','cargo')),
 vehicleId INTEGER REFERENCES vehicles, bookingId INTEGER REFERENCES bookings, cargoId INTEGER REFERENCES cargo ON DELETE CASCADE,
 png BLOB NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((kind='identity' AND vehicleId IS NULL AND bookingId IS NULL AND cargoId IS NULL) OR
       (kind='vehicle' AND vehicleId IS NOT NULL AND bookingId IS NULL AND cargoId IS NULL) OR
       (kind='delivery' AND bookingId IS NOT NULL AND vehicleId IS NULL AND cargoId IS NULL) OR
       (kind='cargo' AND cargoId IS NOT NULL AND vehicleId IS NULL AND bookingId IS NULL))
);
CREATE UNIQUE INDEX one_delivery_proof ON documents(bookingId) WHERE kind='delivery';
CREATE UNIQUE INDEX one_cargo_image ON documents(cargoId) WHERE kind='cargo';
CREATE TABLE driver_checks (
 id INTEGER PRIMARY KEY,driverId INTEGER NOT NULL REFERENCES users,
 identityDoc INTEGER NOT NULL REFERENCES documents,vehicleDoc INTEGER NOT NULL REFERENCES documents,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),reason TEXT NOT NULL DEFAULT '',
 reviewer INTEGER REFERENCES users,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,reviewedAt TEXT
);
CREATE UNIQUE INDEX pending_check ON driver_checks(driverId) WHERE status='pending';
CREATE TABLE dispute_cases (
 bookingId INTEGER PRIMARY KEY REFERENCES bookings,ticketId INTEGER NOT NULL UNIQUE REFERENCES tickets,
 previousStatus TEXT NOT NULL
);
