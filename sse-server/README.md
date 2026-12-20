# Hostel SSE Relay Server

A zero-dependency Node.js Server-Sent Events (SSE) relay that broadcasts live hostel room availability updates to all connected students on `/Allotment`.

- **PHP** keeps handling normal HTTP requests (login, initial room list, safe MySQL room booking).
- **Node.js** holds open SSE connections (`GET /events`) and pushes `room_update` events whenever PHP calls `POST /notify`.
- **React** listens via `useRoomUpdatesSSE` in `src/Helper/useRoomUpdatesSSE.js` and updates room colors in real time.

## Start Locally

```bash
cd sse-server
npm start
```

Or from the project root:

```bash
node sse-server/server.js
```

By default it listens on `http://0.0.0.0:5001`.

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5001` | HTTP port to listen on |
| `HOST` | `0.0.0.0` | Network interface to bind to |
| `ALLOWED_ORIGIN` | `*` | Allowed CORS origin(s), comma-separated or `*` |
| `SSE_SECRET` | *(empty)* | Optional shared secret; when set, `POST /notify` requires matching `X-SSE-Secret` header |
| `HEARTBEAT_MS` | `25000` | Interval for SSE `: ping` keep-alive comments |

## Frontend `.env`

In the React project root `.env`:

```env
VITE_SSE_URL=http://localhost:5001/events
```

Restart the Vite dev server after changing `.env`.

## Test a Live Room Update (PowerShell)

With the SSE server running and `/Allotment` open in your browser, simulate a room becoming full (for example, `bh4` room `104`):

```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:5001/notify" `
  -ContentType "application/json" `
  -Body '{"hostel_name":"bh4","room_no":"104","vacant_seats":0,"available":1,"block":0}'
```

Room `104` in BH-4 should flip to red immediately in the browser. You can also send multiple rooms at once using `{ "updates": [ ... ] }` or a JSON array `[ ... ]`.

Check connected clients:

```powershell
Invoke-RestMethod -Uri "http://localhost:5001/health"
```

## PHP Backend Integration

See [php-notify-snippet.php](./php-notify-snippet.php) for a ready-to-paste `notifyRoomUpdate()` helper. Call it inside `book_room.php` right after your MySQL `UPDATE` / `COMMIT` succeeds. It uses short timeouts (`300ms` connect / `500ms` total) and never throws, so a down SSE server will never break room bookings.

## Production Deployment Note (Nginx)

When fronting this service with Nginx:

1. Disable response buffering and extend read timeout for `/events`:

```nginx
location /events {
    proxy_pass http://127.0.0.1:5001/events;
    proxy_http_version 1.1;
    proxy_set_header Connection '';
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 1h;
    chunked_transfer_encoding off;
}
```

2. Keep `POST /notify` reachable only from localhost (do **not** expose `/notify` publicly), or set a strong `SSE_SECRET` on both Node.js and PHP.
