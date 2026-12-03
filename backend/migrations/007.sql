CREATE TABLE finance_requests(
 id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users,
 kind TEXT NOT NULL CHECK(kind IN ('withdraw','refund')),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 bookingId INTEGER REFERENCES bookings,
 requestKey TEXT NOT NULL, reason TEXT NOT NULL, reviewNote TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewerId INTEGER REFERENCES users, createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewedAt TEXT,
 UNIQUE(userId,requestKey),
 CHECK((kind='withdraw' AND bookingId IS NULL) OR (kind='refund' AND bookingId IS NOT NULL))
);
CREATE INDEX finance_requests_user ON finance_requests(userId,status);
CREATE UNIQUE INDEX one_live_refund ON finance_requests(bookingId) WHERE kind='refund' AND status!='rejected';

-- Every row transfers the same positive integer across two accounts. The view below
-- presents the debit and credit alongside the original V6 shipment journal.
CREATE TABLE finance_transfers(
 id INTEGER PRIMARY KEY, operation TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('withdraw','refund','subscription')),
 fromAccount TEXT NOT NULL, toAccount TEXT NOT NULL, amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),
 bookingId INTEGER REFERENCES bookings, requestId INTEGER REFERENCES finance_requests, subscriberId INTEGER REFERENCES users,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(fromAccount<>toAccount)
);
CREATE INDEX finance_from_account ON finance_transfers(fromAccount,createdAt);
CREATE INDEX finance_to_account ON finance_transfers(toAccount,createdAt);

CREATE VIEW finance_journal AS
 SELECT 'S'||id AS entryId, CASE WHEN userId IS NULL THEN 'platform:commission' ELSE 'user:'||userId END AS account,
        amount,kind,bookingId,NULL AS requestId,createdAt FROM ledger
 UNION ALL
 SELECT 'D'||id,fromAccount,-amount,kind,bookingId,requestId,createdAt FROM finance_transfers
 UNION ALL
 SELECT 'C'||id,toAccount,amount,kind,bookingId,requestId,createdAt FROM finance_transfers;

CREATE TABLE finance_subscriptions(
 id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,plan TEXT NOT NULL CHECK(plan IN ('driver_pro','business_pro','enterprise')),
 amount INTEGER NOT NULL CHECK(amount>=0),startsAt INTEGER NOT NULL,endsAt INTEGER NOT NULL,requestKey TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(userId,requestKey),CHECK(endsAt>startsAt)
);
CREATE INDEX finance_subscriptions_period ON finance_subscriptions(userId,endsAt);

CREATE TABLE referral_codes(
 userId INTEGER PRIMARY KEY REFERENCES users,code TEXT NOT NULL UNIQUE CHECK(length(code)=16)
);
INSERT INTO referral_codes SELECT id,upper(hex(randomblob(8))) FROM users;
CREATE TRIGGER referral_new_user AFTER INSERT ON users BEGIN
 INSERT INTO referral_codes(userId,code) VALUES(NEW.id,upper(hex(randomblob(8))));
END;
CREATE TABLE referrals(
 userId INTEGER PRIMARY KEY REFERENCES users,referrerId INTEGER NOT NULL REFERENCES users,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,CHECK(referrerId<userId)
);
CREATE INDEX referrals_referrer ON referrals(referrerId);
CREATE TABLE referral_rewards(
 referredId INTEGER PRIMARY KEY REFERENCES referrals(userId),bookingId INTEGER NOT NULL REFERENCES bookings,
 points INTEGER NOT NULL CHECK(points>0),createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER referral_first_settlement AFTER INSERT ON ledger WHEN NEW.kind='freight' BEGIN
 INSERT INTO referral_rewards(referredId,bookingId,points)
 SELECT r.userId,NEW.bookingId,100 FROM referrals r JOIN bookings b ON b.id=NEW.bookingId
 WHERE r.userId IN (b.ownerId,b.driverId)
 ON CONFLICT(referredId) DO NOTHING;
END;
CREATE INDEX finance_ledger_user_date ON ledger(userId,createdAt);
CREATE TABLE finance_expenses(
 id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,category TEXT NOT NULL CHECK(category IN ('fuel','maintenance','road','office','other')),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0),occurredOn TEXT NOT NULL,note TEXT NOT NULL,requestKey TEXT NOT NULL,
 createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(userId,requestKey)
);
CREATE INDEX finance_expense_date ON finance_expenses(userId,occurredOn);
