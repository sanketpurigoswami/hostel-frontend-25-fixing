import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BODY_BYTES = 64 * 1024; // 64 KB

function parseAllowedOrigins(raw) {
  if (!raw || raw.trim() === "*") return "*";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function setCorsHeaders(req, res, allowedOrigins) {
  const requestOrigin = req.headers.origin;
  if (allowedOrigins === "*") {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader("Access-Control-Allow-Origin", requestOrigin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-SSE-Secret");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function toFiniteNumber(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

// Normalize incoming room update and build "<hostel_name>_<room_no>" roomId
function normalizeUpdate(item) {
  if (!item || typeof item !== "object") return null;

  const hasHostelAndRoom =
    item.hostel_name !== undefined &&
    item.hostel_name !== null &&
    String(item.hostel_name).trim() !== "" &&
    item.room_no !== undefined &&
    item.room_no !== null &&
    String(item.room_no).trim() !== "";

  const roomId = item.roomId
    ? String(item.roomId).trim()
    : hasHostelAndRoom
      ? `${String(item.hostel_name).trim()}_${String(item.room_no).trim()}`
      : "";

  if (!roomId) return null;

  const normalized = {
    roomId,
    updatedAt: new Date().toISOString(),
  };

  if (item.hostel_name !== undefined && item.hostel_name !== null) {
    normalized.hostel_name = String(item.hostel_name).trim();
  }
  if (item.room_no !== undefined && item.room_no !== null) {
    normalized.room_no = item.room_no;
  }

  const vacantSeats = toFiniteNumber(item.vacant_seats);
  if (vacantSeats !== undefined) normalized.vacant_seats = vacantSeats;

  const totalSeats = toFiniteNumber(item.total_seats);
  if (totalSeats !== undefined) normalized.total_seats = totalSeats;

  const available = toFiniteNumber(item.available);
  if (available !== undefined) normalized.available = available;

  const block = toFiniteNumber(item.block);
  if (block !== undefined) normalized.block = block;

  return normalized;
}

function extractRawUpdates(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    if (Array.isArray(payload.updates)) return payload.updates;
    return [payload];
  }
  return [];
}

function readRequestBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        const err = new Error("Payload too large");
        err.code = "PAYLOAD_TOO_LARGE";
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    req.on("error", reject);
  });
}

export function createSseServer(options = {}) {
  const allowedOrigins = parseAllowedOrigins(
    options.allowedOrigin ?? process.env.ALLOWED_ORIGIN ?? "*"
  );
  const sseSecret = options.sseSecret ?? process.env.SSE_SECRET ?? "";
  const heartbeatMs = Number(
    options.heartbeatMs ?? process.env.HEARTBEAT_MS ?? 25000
  );

  const clients = new Set();

  // Keep-alive ping so proxies don't drop idle SSE connections
  const heartbeatTimer = setInterval(() => {
    for (const clientRes of clients) {
      try {
        clientRes.write(": ping\n\n");
      } catch {
        clients.delete(clientRes);
      }
    }
  }, heartbeatMs);

  // Do not keep the event loop alive solely because of the heartbeat timer.
  if (typeof heartbeatTimer.unref === "function") {
    heartbeatTimer.unref();
  }

  const server = http.createServer(async (req, res) => {
    setCorsHeaders(req, res, allowedOrigins);

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const requestUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = requestUrl.pathname;

    if (req.method === "GET" && pathname === "/health") {
      sendJson(res, 200, {
        status: "ok",
        connectedClients: clients.size,
        uptimeSeconds: Math.floor(process.uptime()),
      });
      return;
    }

    // SSE stream endpoint for connected students
    if (req.method === "GET" && pathname === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.flushHeaders?.();

      res.write("retry: 3000\n\n");
      res.write(`event: connected\ndata: ${JSON.stringify({ status: "connected" })}\n\n`);

      clients.add(res);

      const cleanup = () => {
        clients.delete(res);
      };

      req.on("close", cleanup);
      res.on("error", cleanup);
      return;
    }

    // Broadcast room updates sent by PHP after a booking/change
    if (req.method === "POST" && pathname === "/notify") {
      if (sseSecret && req.headers["x-sse-secret"] !== sseSecret) {
        sendJson(res, 401, { status: "error", message: "Unauthorized" });
        return;
      }

      let rawBody;
      try {
        rawBody = await readRequestBody(req);
      } catch (err) {
        if (err.code === "PAYLOAD_TOO_LARGE") {
          sendJson(res, 413, { status: "error", message: "Payload too large" });
          return;
        }
        sendJson(res, 400, { status: "error", message: "Failed to read request body" });
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(rawBody || "{}");
      } catch {
        sendJson(res, 400, { status: "error", message: "Invalid JSON payload" });
        return;
      }

      const normalizedUpdates = extractRawUpdates(parsed)
        .map(normalizeUpdate)
        .filter(Boolean);

      if (normalizedUpdates.length === 0) {
        sendJson(res, 400, {
          status: "error",
          message: "Provide at least one update with roomId or both hostel_name and room_no",
        });
        return;
      }

      const message = `event: room_update\ndata: ${JSON.stringify({
        updates: normalizedUpdates,
      })}\n\n`;

      let deliveredCount = 0;
      for (const clientRes of clients) {
        try {
          clientRes.write(message);
          deliveredCount += 1;
        } catch {
          clients.delete(clientRes);
        }
      }

      sendJson(res, 200, {
        status: "ok",
        broadcastTo: deliveredCount,
        updates: normalizedUpdates,
      });
      return;
    }

    sendJson(res, 404, { status: "error", message: "Not found" });
  });

  // Tear down heartbeat and open streams on shutdown
  const closeAll = () => {
    clearInterval(heartbeatTimer);
    for (const clientRes of clients) {
      try {
        clientRes.end();
      } catch {
        // Ignore errors while tearing down open streams.
      }
    }
    clients.clear();
  };

  server.on("close", closeAll);

  return { server, clients, closeAll };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const PORT = Number(process.env.PORT || 5001);
  const HOST = process.env.HOST || "0.0.0.0";
  const { server, closeAll } = createSseServer();

  server.listen(PORT, HOST, () => {
    console.log(`Hostel SSE server listening on http://${HOST}:${PORT}`);
    console.log(`  SSE stream : GET  /events`);
    console.log(`  Notify hook: POST /notify`);
    console.log(`  Health     : GET  /health`);
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}, shutting down SSE server...`);
    closeAll();
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
