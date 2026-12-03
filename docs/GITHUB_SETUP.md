# Repository checks

Commit the release source and build assets to a private repository. The included workflow targets Node 24, installs both dependency locks, builds the client and server, runs the test suites and drives Chromium through the freight workflow. The workflow does not publish or deploy. Supply production settings through the host's secrets manager. Keep database files, factor keys, backups and .env outside Git.
