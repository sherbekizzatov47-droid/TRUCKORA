-- Company records live in an explicit tenant. A profile's organization text never grants membership.
CREATE TABLE companies (
  id INTEGER PRIMARY KEY, ownerId INTEGER NOT NULL REFERENCES users, name TEXT NOT NULL,
  region TEXT NOT NULL, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE company_members (
  companyId INTEGER NOT NULL REFERENCES companies, userId INTEGER NOT NULL REFERENCES users,
  role TEXT NOT NULL CHECK(role IN ('owner','manager','dispatcher','driver','accountant','analyst')),
  department TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  joinedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(companyId,userId)
);
CREATE INDEX company_user_roles ON company_members(userId,active);
CREATE UNIQUE INDEX company_single_owner ON company_members(companyId) WHERE role='owner' AND active=1;
CREATE TABLE company_invitations (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies, email TEXT NOT NULL COLLATE NOCASE,
  role TEXT NOT NULL CHECK(role IN ('manager','dispatcher','driver','accountant','analyst')),
  codeHash TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, invitedBy INTEGER NOT NULL REFERENCES users,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','revoked')),
  createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX company_open_invite ON company_invitations(companyId,email) WHERE status='pending';
CREATE TABLE company_fleet (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies, vehicleId INTEGER NOT NULL REFERENCES vehicles,
  driverId INTEGER NOT NULL REFERENCES users, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  mileage INTEGER NOT NULL DEFAULT 0 CHECK(mileage>=0), insuranceUntil TEXT, registrationUntil TEXT,
  joinedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(companyId,id),
  FOREIGN KEY(companyId,driverId) REFERENCES company_members(companyId,userId)
);
CREATE UNIQUE INDEX one_active_fleet ON company_fleet(vehicleId) WHERE active=1;
CREATE TABLE company_clients (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies, name TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', followUp TEXT, UNIQUE(companyId,id)
);
CREATE TABLE company_jobs (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies, clientId INTEGER,
  title TEXT NOT NULL, origin TEXT NOT NULL, destination TEXT NOT NULL, weightKg INTEGER NOT NULL CHECK(weightKg>0),
  volume REAL NOT NULL CHECK(volume>0), vehicle TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0),
  createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(companyId,id), CHECK(origin != destination),
  FOREIGN KEY(companyId,clientId) REFERENCES company_clients(companyId,id)
);
CREATE TABLE company_assignments (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL, jobId INTEGER NOT NULL, fleetId INTEGER NOT NULL,
  driverId INTEGER NOT NULL, startsAt TEXT NOT NULL, endsAt TEXT NOT NULL, createdBy INTEGER NOT NULL REFERENCES users,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','done','cancelled')),
  changedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(startsAt<endsAt),
  FOREIGN KEY(companyId,jobId) REFERENCES company_jobs(companyId,id),
  FOREIGN KEY(companyId,fleetId) REFERENCES company_fleet(companyId,id),
  FOREIGN KEY(companyId,driverId) REFERENCES company_members(companyId,userId)
);
CREATE UNIQUE INDEX one_live_job ON company_assignments(companyId,jobId) WHERE status!='cancelled';
CREATE INDEX assignment_driver_window ON company_assignments(driverId,startsAt,endsAt) WHERE status='scheduled';
CREATE INDEX assignment_fleet_window ON company_assignments(fleetId,startsAt,endsAt) WHERE status='scheduled';
CREATE TABLE company_maintenance (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL, fleetId INTEGER NOT NULL,
  title TEXT NOT NULL, startsAt TEXT NOT NULL, endsAt TEXT NOT NULL, dueKm INTEGER NOT NULL CHECK(dueKm>=0),
  expense INTEGER NOT NULL DEFAULT 0 CHECK(expense>=0), status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','done','cancelled')),
  changedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(startsAt<endsAt),
  FOREIGN KEY(companyId,fleetId) REFERENCES company_fleet(companyId,id)
);
CREATE INDEX maintenance_window ON company_maintenance(fleetId,startsAt,endsAt) WHERE status='scheduled';
CREATE TABLE company_fuel (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL, fleetId INTEGER NOT NULL, day TEXT NOT NULL,
  liters REAL NOT NULL CHECK(liters>0), expense INTEGER NOT NULL CHECK(expense>=0), mileage INTEGER NOT NULL CHECK(mileage>=0),
  FOREIGN KEY(companyId,fleetId) REFERENCES company_fleet(companyId,id)
);
CREATE TABLE company_warehouses (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies, name TEXT NOT NULL, city TEXT NOT NULL,
  capacity REAL NOT NULL CHECK(capacity>0), UNIQUE(companyId,id)
);
CREATE TABLE company_stock (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL, warehouseId INTEGER NOT NULL, item TEXT NOT NULL COLLATE NOCASE,
  delta REAL NOT NULL CHECK(delta!=0), recordedBy INTEGER NOT NULL REFERENCES users,
  createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(companyId,warehouseId) REFERENCES company_warehouses(companyId,id)
);
CREATE INDEX stock_item ON company_stock(companyId,warehouseId,item);
CREATE TABLE company_departments (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL REFERENCES companies,
  name TEXT NOT NULL COLLATE NOCASE, UNIQUE(companyId,name)
);
ALTER TABLE company_jobs ADD COLUMN stops TEXT NOT NULL DEFAULT '[]';
CREATE TABLE company_client_records (
  id INTEGER PRIMARY KEY, companyId INTEGER NOT NULL, clientId INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('note','contract','invoice')),
  text TEXT NOT NULL, due TEXT, amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0),
  settledAt TEXT, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(companyId,clientId) REFERENCES company_clients(companyId,id)
);
CREATE INDEX company_client_history ON company_client_records(companyId,clientId,id);
