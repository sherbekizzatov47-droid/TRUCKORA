# V10 release verification

Linux, Node 24, local Chromium and Playwright. Tests create real temporary SQLite databases and use isolated accounts. The V6 baseline was tested before the upgrade.

| Check | Observed result |
| --- | --- |
| Production build | Vite completed and esbuild produced backend/server.bundle.mjs. The on-demand Three.js chunk exceeds Vite's 500 kB notice threshold. |
| npm test | 12 frontend tests passed. The Node runner reported 15 passed, including the HTTP parent suite, 13 HTTP subtests and one storage test. |
| Freight, through the browser | Owner, driver and company registration, login, onboarding, cargo, vehicle, return trip, matching, revised bid, accepted booking, readable contract PDF, private chat, one-use handoffs, GPS, delivery photo, completion, reviews and balanced ledger passed. |
| Restart | The gateway and API stopped and restarted. Existing sessions, one shipment, eight timeline entries, two messages, two reviews and three settlement entries survived. SQLite integrity passed. |
| V10 in the browser | Company and department creation, saved assistant conversation, Ctrl+K search into the private booking, finance and company layout at 1920×1080, 1440×900, 1024×768 and 390×844, persisted interface language, and public pages in Uzbek, English and Russian passed. The instrumented private flows reported zero console errors or failed requests. |
| V10 over HTTP | Confirmed draft actions with replay protection, tenant and search isolation, invalid vehicle capacity rejection, mixed packing and saved-plan revisions, PDF export, route estimate, financial approvals, subscription entitlement, private attachment, notification preference, TOTP recovery and session revocation passed. |
| Upgrade and backup | A populated version 1 fixture migrated to version 8 and reopened. The online backup passed integrity checks. A separate copy of the pre-upgrade version 2 backup retained all previous columns and rows in all 20 original tables, passed integrity checks and had no foreign-key errors. |
| Distribution | The archive contains the production builds and startup scripts. Clean-extraction checks use the included launcher without installing npm dependencies. |

Reproduce the build and source suite with Node 24 using `npm run setup`, `npm run build` and `npm test`. Run `python tests/browser.py` with Python Playwright and Chromium installed. The API suite and browser test can also run against the extracted, prebuilt release.

Native Windows batch behavior, physical devices, public hosts, payment providers and GitHub-hosted CI were not exercised. See FEATURES.md for workflow-specific coverage.
