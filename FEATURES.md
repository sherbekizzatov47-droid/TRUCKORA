# TRUCKORA V10 release scope

| Capability | Verification status | Scope |
| --- | --- | --- |
| Core freight marketplace | WORKING AND TESTED | Owner, driver and company registration, profile, login, session expiry, cargo, vehicles, return trips, matching, offers, acceptance and a single booking. |
| Shipment fulfilment | WORKING AND TESTED | Private PDFs and messages, one-use pickup and delivery codes, location shared by the driver, delivery proof, dispute, completion and reviews. |
| Persistence and identity | WORKING AND TESTED | Real SQLite, migration and restart, backup integrity, old records, private images, TOTP, recovery codes and session revocation. |
| Capacity and packing | WORKING AND TESTED | Equipment envelopes, route and capacity matching, two package types, saved loads, private PDF, conflicting revision rejection and 3D rendering. |
| Calculators | WORKING AND TESTED | SmartPrice, fuel and profit assumptions, editable costs, and two-load planning. A multi-load plan is advisory. |
| Tenant management | WORKING AND TESTED | Company creation, department, scoped invitations, joining and role restrictions. |
| Copilot and command search | WORKING AND TESTED | Local intent and calculation tools over authorized data, saved conversations, confirmed cargo drafts and private search. |
| Communications | WORKING AND TESTED | Booking-specific replies, PDF attachment, read receipts, notification preferences, regional operator scope. |
| Wallet | SIMULATED LOCALLY | Balanced settlement, withdrawal approval, replay protection, subscription entitlement. Amounts stay in SQLite. |
| Presentation and public site | WORKING AND TESTED | 19-slide deck with a scenario calculator and server-rendered marketing in Uzbek, Russian and English. |
| Localization | WORKING AND TESTED for covered text | Persisted locale, navigation, selected shared forms, public pages. Some dashboard tools, validation and operator text remain Uzbek. |
| Additional enterprise workflows | IMPLEMENTED BUT NOT FULLY TESTED | Fleet assignment, maintenance, CRM, warehouse movements, referral rewards, extended exports, route saving, speech input, SmartTranslate phrasebook, offline public fallback, pickup photo and investor fullscreen. The verified flows are detailed in TEST_REPORT.md. |
| External infrastructure | REQUIRES EXTERNAL CONFIGURATION | Public hosting, domain, TLS, Search Console, GitHub Actions service run and optional OSRM routing. |
| Ecosystem | NOT IMPLEMENTED | Native mobile clients, Telegram apps, general OCR, photo-based damage identification, live payment/insurance integrations, carrier partner API and production forecasting. |
