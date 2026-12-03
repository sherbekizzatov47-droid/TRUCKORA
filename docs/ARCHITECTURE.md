# Architecture

The release launches a Node gateway on loopback port 5173 and a child Express server on loopback port 4000. The gateway forwards browser requests to that exact backend. Express serves the Vite production assets and JSON endpoints under the same origin. A startup health check reads both before the Windows launcher opens the browser.

React Router supplies authenticated hash routes. Auth first resolves the server cookie. Onboarding saves the profile before opening the workspace. The market, bids, documents, messages and wallet all read server responses. Browser storage holds the theme preference. A failed write surfaces its server error and leaves the form available.

The shared matching engine uses the bundled city graph, a 65 km/h planning assumption and per-stop handling time. A two-cargo calculation explores pickup and drop-off sequences while tracking the load on each leg. Single-cargo bidding separately checks available volume. Acceptance reserves a driver for that departure day as a conservative conflict rule. MultiCargo is a planner and does not reserve two separate cargos in one booking.

The backend uses Node's built-in SQLite driver. Prepared statements, unique indexes and immediate transactions protect accepted offers, shipments, code use and settlement. Frontend polling refreshes markets and chat. Three.js and Leaflet load only on relevant views. Node bundles the server code with esbuild. The migration SQL, Unicode trie and PDF font are release runtime assets.

Company membership and action permissions scope the business workspace. Copilot records tool results and confirmations, while command search applies record visibility before returning matches. Public translations render server-side. Browser language and theme are stored locally. Mixed-item packing runs locally and the API validates layouts before saving.
