# Contributions

**Contributor:** Sanket Puri Goswami  
**Commit:** `75f23e7` — *added the node server and sse for live updates on room booking*

---

## Real-Time Room Availability Updates (SSE + Node.js Relay)

### Architecture Summary
- **PHP Backend (existing):** Continues handling normal HTTP requests (authentication, initial room data, and atomic MySQL room bookings).
- **Node.js SSE Relay (`sse-server/`):** Holds open client connections (`GET /events`) using a single lightweight process and broadcasts room availability updates whenever PHP sends `POST /notify`.
- **React Frontend:** Connects via `EventSource` using `useRoomUpdatesSSE`, updates room button states in real time without page refreshes, and safely handles collisions when a student's selected room is booked by someone else.

### Files Added & Modified
- [`sse-server/server.js`](sse-server/server.js) — Zero-dependency `node:http` SSE server implementing `GET /events`, `POST /notify`, and `GET /health`, with CORS support, optional `X-SSE-Secret` authentication, 25s `: ping` heartbeats, a 64 KB payload limit, and graceful `SIGINT`/`SIGTERM` shutdown.
- [`sse-server/package.json`](sse-server/package.json) — Standalone ESM package configuration (`npm start`).
- [`sse-server/php-notify-snippet.php`](sse-server/php-notify-snippet.php) — Drop-in `notifyRoomUpdate()` cURL helper for PHP `book_room.php` with short timeouts (`300ms` connect / `500ms` total) so booking requests never block or fail if the SSE server is down.
- [`sse-server/README.md`](sse-server/README.md) — Local setup, environment variables, PowerShell test command, and Nginx reverse-proxy notes.
- [`src/Helper/useRoomUpdatesSSE.js`](src/Helper/useRoomUpdatesSSE.js) — Custom React hook managing the `EventSource` lifecycle, safe `room_update` parsing, reconnect detection, and `{ connectionStatus }`.
- [`src/Pages/Allotment Layout/Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx) — Added immutable `patchHostelState()` helper for targeted floor/wing updates, silent background re-sync on SSE reconnect, auto-deselection + toast warning when a student's selected room becomes full or unavailable, and a live-connection status indicator in the header.
- [`src/components/ProceedButton/ProceedButton.jsx`](src/components/ProceedButton/ProceedButton.jsx) — Resets CAPTCHA verification, guards `handleProceed`, and disables **Proceed** automatically if the selected room is cleared mid-selection by a live update.
- [`.eslintrc.cjs`](.eslintrc.cjs) — Added `sse-server` to `ignorePatterns`.
- `.env` *(local, gitignored)* — Added `VITE_SSE_URL=http://localhost:5001/events`.

---

## Verification
- `npx eslint src/Helper/useRoomUpdatesSSE.js` — Passed with 0 errors and 0 warnings.
- `npm run build` — Clean Vite production build.
- End-to-end SSE relay test verifying:
  - `GET /health` returns `200` with `{ status: "ok", connectedClients, uptimeSeconds }`.
  - `GET /events` streams `event: connected` and broadcasts `event: room_update` payloads.
  - `POST /notify` enforces `X-SSE-Secret` (`401` without secret, `200` with matching secret when configured).
