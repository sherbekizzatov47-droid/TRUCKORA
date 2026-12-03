CREATE TABLE loading_plans (
  id INTEGER PRIMARY KEY, ownerId INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
  manifest TEXT NOT NULL CHECK(json_valid(manifest)), revision INTEGER NOT NULL DEFAULT 1,
  updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX load_plans_owner ON loading_plans(ownerId,id);
CREATE TABLE saved_routes (
  id INTEGER PRIMARY KEY, ownerId INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, stops TEXT NOT NULL CHECK(json_valid(stops)),
  consumption REAL NOT NULL, fuelPrice INTEGER NOT NULL,
  createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX saved_routes_owner ON saved_routes(ownerId,id);
