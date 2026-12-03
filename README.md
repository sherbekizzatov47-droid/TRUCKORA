# TRUCKORA V10 TITAN GLOBAL

An Uzbek-language freight marketplace for cargo owners, drivers and companies. Separate users can publish cargo, negotiate an offer, book a trip, exchange documents and messages, verify delivery and complete a shipment. SQLite stores the records on the server.

## Start the release

Install **Node.js 24 LTS** and extract the whole ZIP into a writable folder. On Windows, double-click **START.bat**. Leave its console open. **STOP.bat** closes this release's running instance. The application starts at **http://127.0.0.1:5173**. Registration is open for cargo owners, drivers and company accounts.

On Linux, macOS or Windows, the same launcher runs with:

```sh
node scripts/start.mjs
```

The ZIP includes the production frontend, optimized local truck footage, fonts, and bundled backend. Normal startup does not use npm or the internet. The API listens on loopback port 4000. The launcher verifies both the API and the frontend before reporting readiness. Use the same hostname throughout a session.

**Data location** — `data/truckora.sqlite` inside the extracted folder. Keep this folder when upgrading. `npm run backup` creates a consistent SQLite backup. See [database and restore instructions](docs/DATABASE.md).

The authenticated workspace includes **Kompaniya**, **AI yordamchi**, **Moliya** and **Ctrl+K** search. The public website starts at **/public/**. Use **Sozlamalar** for account security and the interface language.

## Try the complete workflow

Use two separate browser profiles. Register one as **Yuk egasi** and one as **Haydovchi**. Different tabs in a single profile share their login cookie. The exact demonstration inputs and Uzbek interface labels are in [the demo walkthrough](docs/INVESTOR_DEMO.md).

## Verification and scope

[TEST_REPORT.md](TEST_REPORT.md) records the test environment and results. [FEATURES.md](FEATURES.md) lists the implemented release scope and outstanding items from the V10 brief. Payment entries are a local simulation in integer Uzbek so‘m. Physical delivery verification relies on the counterparties sharing a one-time code. Administrative approval records a human decision.

## Develop and test

From the repository root with Node.js 24 and npm:

```sh
npm run setup
npm run build
npm test
```

For hot reload, run `node backend/server.js` and `npm --prefix frontend run dev` in separate terminals. Stop the release launcher first so the default ports are free. Rebuild after source changes before running the release acceptance suite. To replay Chromium acceptance, install Python 3, the Playwright Python package, and Chromium. Set `CHROMIUM_PATH` to the executable when it is outside PATH, then run `python tests/browser.py`. The tests create and remove separate temporary databases.

[Architecture](docs/ARCHITECTURE.md) · [REST API](docs/API.md) · [Security](docs/SECURITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Asset credits](docs/ASSETS.md)
