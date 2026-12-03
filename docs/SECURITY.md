# Security and privacy

The release runs on loopback by default. Non-local production service requires HTTPS, secure cookies and persistent private storage. The supplied Render configuration illustrates that topology and has not been deployed.

Passwords use scrypt with individual random salts. Session tokens are generated from 32 random bytes, stored as digests, and sent in HTTP-only SameSite=Lax cookies. Ordinary login sessions last up to 12 hours, remembered sessions up to 30 days. Logout revokes a session. A password change revokes old sessions and issues a fresh cookie. The auth throttle allows 40 attempts per source IP per minute per process.

Every bid, booking, private message, location, review, code and private image read has server-side authorization. Mutation requests enforce same-origin browser requests and expected media types. Code generation is owner-only, code consumption is driver-only, and completion is owner-only. A regenerated code replaces the earlier one. Five failed attempts lock it. The administrator can resume a disputed shipment after reviewing its support ticket.

Browser photos are normalized locally before upload. The server accepts PNG only, enforces a three-megabyte and bounded pixel limit, decodes the file and re-encodes the pixels. Private images have no public file path. Uploaded identity documents and backup files may contain sensitive information. Restrict access to the database volume at the OS level.

Provision the optional administrator using QY_LOCAL_ADMIN_EMAIL and QY_LOCAL_ADMIN_PASSWORD at first start. The account is created only when the configured email is free. An existing ordinary account is never promoted by changing an environment variable. Use the profile password-change flow to rotate an existing administrator password.

Two-factor enrollment uses a password check, encrypted TOTP secrets and one-time hashed recovery codes. Enabling the factor revokes other sessions. Chat attachments require booking participation and PDFs download as attachments. Search, Copilot confirmations and tenant operations check the current user on the server. Regional staff are restricted to their assigned region.
