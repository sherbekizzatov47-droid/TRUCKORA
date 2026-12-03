# Running Truckora

Use a writable extraction folder and Node.js 24 LTS. Normal startup runs the included production build and checks both local ports. It does not terminate listeners that belong to other programs. Choose different PORT and FRONTEND_PORT values in a root .env if the defaults are already occupied. Use the same values when stopping the launcher.

Windows users can run START.bat and STOP.bat. The cross-platform targets are `node scripts/start.mjs` and `node scripts/start.mjs --stop`. The standalone PowerShell development scripts are optional. Start-Backend.ps1 runs the bundled server. Start-Frontend.ps1 starts Vite and installs missing frontend development dependencies.

For a single-instance host, build with `npm run setup` followed by `npm run build` and run `node backend/server.bundle.mjs`. Set QY_BIND_HOST for the host listener, TRUCKORA_DB on a persistent volume and COOKIE_SECURE=true behind HTTPS. Serve both assets and the API under one public origin and preserve its Host at the reverse proxy. Configure and test backups before using real user data. A horizontally scaled API with independent local SQLite files would split the freight book.

The Vercel frontend build configuration is included for source compatibility. A separate static deployment still needs a same-origin /api reverse proxy to a persistent backend. No production domain or credential is included. No hosting was provisioned.

Use PUBLIC_ORIGIN for production canonical links. Back up both persistent SQLite data and the independent TOTP encryption key. Optional per-request timing and status logs use TRUCKORA_REQUEST_LOG=true. The included hosting blueprint and CI configuration are ready for configuration in the operator’s account.
