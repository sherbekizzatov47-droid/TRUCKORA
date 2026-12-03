CREATE TABLE vehicle_service(id INTEGER PRIMARY KEY,vehicleId INTEGER NOT NULL REFERENCES vehicles,kind TEXT NOT NULL,dueOn TEXT NOT NULL,dueKm INTEGER NOT NULL,completedOn TEXT,expenseId INTEGER UNIQUE REFERENCES finance_expenses);
CREATE INDEX service_vehicle ON vehicle_service(vehicleId,id);
