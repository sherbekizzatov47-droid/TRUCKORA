# REST API

The base path is `/api`. Mutation bodies are JSON except image uploads, which send raw PNG bytes. Success responses use HTTP 200, 201 or 204. Errors return an HTTP status and a JSON error message. The browser sends the session cookie automatically. Private endpoints require a session and, for freight actions, a completed profile.

| Method and route | Operation |
|---|---|
| GET /health, /session, /me | Schema health, current optional session, authenticated profile |
| POST /register, /login, /logout | Account and session lifecycle |
| PUT /profile, /password | Profile completion/edit, authenticated password change |
| GET /workspace | Authorized cargo, trips, matches, offers, bookings, ledger, notices, checks and tickets |
| POST /cargo | Create draft or published cargo |
| PUT or DELETE /cargo/:id | Owner edit or eligible deletion |
| PUT /cargo/:id/favorite | Save or remove favorite with boolean saved |
| POST /vehicles, /trips | Create an owned vehicle or publish its return trip |
| POST /cargo/:id/offers | Driver sends tripId and integer amount |
| PUT /offers/:id | Driver edits/withdraws or owner rejects using action |
| POST /offers/:id/accept | Owner sends expectedAmount and receives booking id |
| GET /bookings/:id | Participant event, message, review and location history |
| GET /bookings/:id/contract.pdf | Download booking agreement |
| POST /bookings/:id/code | Owner issues a pickup or delivered code |
| POST /bookings/:id/status | Authorized transition, with code for pickup/delivery and reason for dispute |
| POST /bookings/:id/messages, /location, /reviews | Send message, publish consented coordinates, submit review |
| POST /images/:kind/:id | Upload identity, vehicle, delivery or cargo image for that resource |
| GET /images/:id | Read an image when authorized for that resource |
| POST /driver-checks | Submit owned identityDoc and vehicleDoc ids for review |
| POST /notifications/read, /support | Mark own notifications read or file support request |
| GET /admin | Admin account overview, tickets, verification, audit and commission |
| PUT /admin/tickets/:id | Close ticket and resume associated disputed shipment |
| PUT /admin/driver-checks/:id | Approve or reject with reason |

The executable request examples in `tests/api.test.mjs` cover field names, expected responses, expiry, ownership and state transitions.

## V10 routes

All private resources require the session cookie. Most also require a completed profile. GET /api/companies lists memberships. Nested company resources check membership and the permission required for that operation. GET /api/search?q= searches visible records. POST /api/copilot/ask stores turns and POST /api/copilot/actions/:id confirms or cancels a proposed draft. See COPILOT.md for request examples.

GET /api/loading-plans lists personal plans. Updates require the expected revision. GET /api/finance exposes the caller's local ledger and entitlements. GET /api/identity lists sessions. POST /api/bookings/:id/files accepts bounded PNG or PDF payloads from participants. JSON chat messages may include replyTo. PUT /api/preferences controls notification categories. GET /api/operator requires an operator assignment or admin role. Public site pages, robots.txt and sitemap.xml do not require a session.
