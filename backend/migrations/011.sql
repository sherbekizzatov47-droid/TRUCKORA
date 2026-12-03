CREATE TABLE business_settings(userId INTEGER PRIMARY KEY REFERENCES users,minMargin REAL NOT NULL CHECK(minMargin BETWEEN 0 AND 100));
CREATE TABLE receivables(id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,customer TEXT NOT NULL,dueOn TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),quoteId INTEGER UNIQUE REFERENCES business_quotes,bookingId INTEGER UNIQUE REFERENCES bookings,issuedOn TEXT NOT NULL,CHECK((quoteId IS NULL)!=(bookingId IS NULL)));
CREATE INDEX debt_owner ON receivables(userId,dueOn);
CREATE TABLE debt_payments(id INTEGER PRIMARY KEY,debtId INTEGER NOT NULL REFERENCES receivables,amount INTEGER NOT NULL CHECK(amount>0),paidOn TEXT NOT NULL,requestKey TEXT NOT NULL,UNIQUE(debtId,requestKey));
