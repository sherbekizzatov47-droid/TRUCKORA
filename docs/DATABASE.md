# SQLite storage and backups

`TRUCKORA_DB` overrides the default file `data/truckora.sqlite`. SQLite enables foreign keys, WAL journaling and a five-second busy timeout. Schema updates run under an immediate transaction and use `PRAGMA user_version`. Version 1 defines the core freight records. Version 2 adds image documents, driver verification and dispute cases.

- Users hold roles, profile fields and salted password verifiers. Sessions contain token digests and expiration times.
- Vehicles belong to drivers. Trips reference vehicles. Cargo belongs to owners or companies. An offer binds a driver, a return trip and a cargo listing.
- One accepted offer creates one booking. The booking also holds the current shipment state, price and party names. Each transition appends an event.
- Verification codes store a salted digest, expiry, use and attempt counts. Location reports and private conversations reference the booking.
- A completed booking creates three ledger entries. A unique booking/kind constraint prevents duplicate entries. The signed amounts sum to zero.
- Documents store validated image pixels as PNG blobs. Driver checks reference both documents. Delivery proofs reference bookings. Backup includes these records.
- Favorites, reviews, notices, support tickets, dispute cases and the audit table have separate constraints and ownership checks.

## Backup and restore

Run `npm run backup` while the app is available. The online backup API writes a consistent database in `backups/`. It then executes `PRAGMA integrity_check`. Set `TRUCKORA_BACKUP_DIR` to choose another directory. Protect backups like the original database because they include private account and document records.

To test a restore, set `TRUCKORA_DB` to a copy of the backup at a new path and start the release. To replace a live database, stop Truckora first and retain a copy of the whole old data directory. Use a clean directory for the restored database so old WAL/SHM files are never mixed with it.

On the first migration an existing V4 `backend/accounts.local.json` can be imported with its original password hashes. The upload included no accounts or browser records. V4 cargo and booking browser blobs have no authenticated ownership mapping and are not automatically attributed to new users.

## V10 upgrades

Migrations 003–008 add vehicle measurements and auction history, companies and teams, private assistant history, load plans, financial journals and identity controls. New schema version 8 accepts earlier databases. Historical equipment outside current limits remains accessible to its owner for correction.

For two-factor credentials, separately back up the 32-byte file beside the database named after the database with a .key suffix, or the configured TRUCKORA_FACTOR_KEY from your secrets manager. Restore the same key with the corresponding database. The SQLite backup contains encrypted factor secrets and hashed recovery codes. Restrict access to both backups and keep the encryption key separate.
