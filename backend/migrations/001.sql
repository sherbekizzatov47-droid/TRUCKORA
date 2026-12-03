CREATE TABLE users (
 id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
 phone TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','driver','business','admin')),
 salt TEXT NOT NULL, hash TEXT NOT NULL, region TEXT NOT NULL DEFAULT '', organization TEXT NOT NULL DEFAULT '',
 onboarded INTEGER NOT NULL DEFAULT 0, termsAt TEXT, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sessions (digest TEXT PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL);
CREATE INDEX sessions_user ON sessions(userId);
CREATE TABLE vehicles (
 id INTEGER PRIMARY KEY, driverId INTEGER NOT NULL REFERENCES users, plate TEXT NOT NULL UNIQUE,
 vehicle TEXT NOT NULL, capacityKg INTEGER NOT NULL CHECK(capacityKg>0), volume REAL NOT NULL CHECK(volume>0)
);
CREATE TABLE trips (
 id INTEGER PRIMARY KEY, vehicleId INTEGER NOT NULL REFERENCES vehicles, currentCity TEXT NOT NULL,
 returnCity TEXT NOT NULL, departureDate TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL,
 availableKg INTEGER NOT NULL CHECK(availableKg>0), availableVolume REAL NOT NULL CHECK(availableVolume>0),
 UNIQUE(vehicleId, departureDate), CHECK(currentCity != returnCity AND start < end)
);
CREATE TABLE cargo (
 id INTEGER PRIMARY KEY, ownerId INTEGER NOT NULL REFERENCES users, cargoType TEXT NOT NULL,
 category TEXT NOT NULL, description TEXT NOT NULL, weightKg INTEGER NOT NULL CHECK(weightKg>0),
 volume REAL NOT NULL CHECK(volume>0), origin TEXT NOT NULL, destination TEXT NOT NULL,
 pickupDate TEXT NOT NULL, deliveryDeadline TEXT NOT NULL, requiredVehicle TEXT NOT NULL,
 offeredPriceUZS INTEGER NOT NULL CHECK(offeredPriceUZS>0), status TEXT NOT NULL
 CHECK(status IN ('draft','open','reserved','delivered','cancelled')), createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(origin != destination AND pickupDate<=deliveryDeadline)
);
CREATE INDEX cargo_market ON cargo(status,pickupDate,origin);
CREATE INDEX cargo_owner ON cargo(ownerId);
CREATE TABLE favorites (userId INTEGER NOT NULL REFERENCES users, cargoId INTEGER NOT NULL REFERENCES cargo ON DELETE CASCADE,PRIMARY KEY(userId,cargoId));
CREATE TABLE offers (
 id INTEGER PRIMARY KEY, cargoId INTEGER NOT NULL REFERENCES cargo, driverId INTEGER NOT NULL REFERENCES users,
 tripId INTEGER NOT NULL REFERENCES trips, amount INTEGER NOT NULL CHECK(amount>0),
 status TEXT NOT NULL CHECK(status IN ('pending','accepted','rejected','withdrawn')), createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX active_offer ON offers(cargoId,driverId) WHERE status IN ('pending','accepted');
CREATE UNIQUE INDEX award ON offers(cargoId) WHERE status='accepted';
CREATE TABLE bookings (
 id INTEGER PRIMARY KEY, offerId INTEGER NOT NULL UNIQUE REFERENCES offers, cargoId INTEGER NOT NULL UNIQUE REFERENCES cargo,
 driverId INTEGER NOT NULL REFERENCES users, ownerId INTEGER NOT NULL REFERENCES users, tripId INTEGER NOT NULL REFERENCES trips,
 status TEXT NOT NULL CHECK(status IN ('booked','pickup','transit','delivered','completed','cancelled','disputed')),
 amount INTEGER NOT NULL CHECK(amount>0), ownerName TEXT NOT NULL, driverName TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(ownerId<>driverId)
);
CREATE INDEX booking_parties ON bookings(ownerId,driverId);
CREATE TABLE events (id INTEGER PRIMARY KEY,bookingId INTEGER NOT NULL REFERENCES bookings,actorId INTEGER NOT NULL REFERENCES users,status TEXT NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE verification (bookingId INTEGER NOT NULL REFERENCES bookings,stage TEXT NOT NULL,salt TEXT NOT NULL,digest TEXT NOT NULL,expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,used INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bookingId,stage));
CREATE TABLE locations (id INTEGER PRIMARY KEY, bookingId INTEGER NOT NULL REFERENCES bookings, lat REAL NOT NULL,lon REAL NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE messages (id INTEGER PRIMARY KEY,bookingId INTEGER NOT NULL REFERENCES bookings,senderId INTEGER NOT NULL REFERENCES users,body TEXT NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX message_thread ON messages(bookingId,id);
CREATE TABLE notifications (id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,body TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX notification_user ON notifications(userId,id);
CREATE TABLE ledger (id INTEGER PRIMARY KEY,bookingId INTEGER NOT NULL REFERENCES bookings,userId INTEGER REFERENCES users,kind TEXT NOT NULL CHECK(kind IN ('freight','earnings','commission')),amount INTEGER NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(bookingId,kind));
CREATE TABLE reviews (id INTEGER PRIMARY KEY,bookingId INTEGER NOT NULL REFERENCES bookings,authorId INTEGER NOT NULL REFERENCES users,subjectId INTEGER NOT NULL REFERENCES users,stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),body TEXT NOT NULL,UNIQUE(bookingId,authorId),CHECK(authorId!=subjectId));
CREATE TABLE tickets (id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,body TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE audit (id INTEGER PRIMARY KEY,userId INTEGER REFERENCES users,action TEXT NOT NULL,resource INTEGER,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
