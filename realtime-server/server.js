import "dotenv/config";

import * as decoding from "lib0/decoding";
import http from "node:http";
import jwt from "jsonwebtoken";

import { WebSocketServer } from "ws";

import {
  setupWSConnection,
} from "@y/websocket-server/utils";

import {
  initializeDistributedSync,
  getDistributedSyncStatus,
  drainPendingUpdates,
  closeDistributedSync,
} from "./distributed-sync.js";

import {
  prepareRoom,
  getRoomSaveStatus,
  finishRoomLoads,
  flushAllSnapshots,
  stopAllSnapshotTimers,
} from "./persistence.js";


// Server configuration

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 1234);

let shuttingDown = false;

const pendingUpgrades = new Set();

const SECRET = process.env.JWT_SECRET_KEY;

const ALGORITHM =
  process.env.JWT_ALGORITHM || "HS256";

if (!SECRET) {
  throw new Error("JWT_SECRET_KEY is missing");
}

if (!process.env.INTERNAL_API_SECRET) {
  throw new Error("INTERNAL_API_SECRET is missing");
}


// Allowed frontend origins

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
];


// HTTP server

const server = http.createServer((req, res) => {
  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader(
      "Access-Control-Allow-Origin",
      origin
    );
  }

  res.setHeader("Vary", "Origin");

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Authorization"
  );

  res.setHeader(
    "Content-Type",
    "application/json"
  );

  res.setHeader("Cache-Control", "no-store");

  function respond(status, data) {
    res.writeHead(status);
    res.end(JSON.stringify(data));
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);

    return res.end();
  }

  try {
    const url = new URL(
      req.url,
      `http://${HOST}:${PORT}`
    );

    if (req.method !== "GET") {
      return respond(405, {
        error: "Method not allowed",
      });
    }


    // Authenticated room save-status endpoint

    if (url.pathname.startsWith("/save-status/")) {
      const roomId = decodeURIComponent(
        url.pathname.slice("/save-status/".length)
      );

      const authorization =
        req.headers.authorization || "";

      if (!authorization.startsWith("Bearer ")) {
        return respond(401, {
          error: "Authentication required",
        });
      }

      const ticket = authorization.slice(7);

      let payload;

      try {
        payload = jwt.verify(ticket, SECRET, {
          algorithms: [ALGORITHM],
          audience: "codesync-realtime",
        });

      } catch {
        return respond(401, {
          error: "Invalid or expired ticket",
        });
      }

      if (
        payload.type !== "websocket" ||
        !payload.sub ||
        typeof payload.exp !== "number" ||
        payload.room_id !== roomId ||
        !["owner", "editor", "viewer"].includes(
          payload.role
        )
      ) {
        return respond(403, {
          error: "Access denied",
        });
      }

      return respond(200, {
        roomId,
        ...getRoomSaveStatus(roomId),
      });
    }


    // Distributed server health endpoint

    if (
      url.pathname === "/" ||
      url.pathname === "/health"
    ) {
      const distributed =
        getDistributedSyncStatus();

      const healthy =
        !shuttingDown &&
        distributed.connected;

      return respond(
        healthy ? 200 : 503,
        {
          status: shuttingDown
            ? "shutting_down"
            : healthy
              ? "healthy"
              : "degraded",

          service: "CodeSync Realtime Server",

          port: PORT,

          persistence: "PostgreSQL enabled",

          saveStatusAPI: "enabled",

          shuttingDown,

          distributed,
        }
      );
    }

    return respond(404, {
      error: "Not found",
    });

  } catch {
    return respond(400, {
      error: "Invalid request",
    });
  }
});


// WebSocket server

const wss = new WebSocketServer({
  noServer: true,

  maxPayload: 1024 * 1024,
});


// Reject unauthorized WebSocket connections

function reject(socket, status) {
  if (!socket.destroyed) {
    socket.end(
      `HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`
    );
  }
}


// Enforce read-only viewer permissions

function enforceViewerPermissions(ws) {
  const originalEmit = ws.emit;

  ws.emit = function (event, ...args) {
    if (event === "message") {
      try {
        const message = new Uint8Array(args[0]);

        const decoder =
          decoding.createDecoder(message);

        const messageType =
          decoding.readVarUint(decoder);

        if (messageType === 0) {
          const syncType =
            decoding.readVarUint(decoder);

          if (syncType !== 0) {
            return false;
          }

        } else if (messageType !== 1) {
          return false;
        }

      } catch {
        console.log(
          "[BLOCKED] Invalid viewer message"
        );

        return false;
      }
    }

    return originalEmit.call(
      this,
      event,
      ...args
    );
  };
}


// Authenticated WebSocket upgrade

server.on("upgrade", async (request, socket, head) => {

  const onSocketError = () => socket.destroy();

  socket.on("error", onSocketError);

  if (shuttingDown) {
    return reject(
      socket,
      "503 Service Unavailable"
    );
  }

  pendingUpgrades.add(socket);

  socket.once("close", () => {
    pendingUpgrades.delete(socket);
  });

  try {
    const url = new URL(
      request.url,
      `http://${HOST}:${PORT}`
    );

    const roomId = decodeURIComponent(
      url.pathname.slice(1)
    );

    const ticket =
      url.searchParams.get("ticket");


    // Validate authentication ticket

    if (!ticket) {
      return reject(
        socket,
        "401 Unauthorized"
      );
    }

    const payload = jwt.verify(ticket, SECRET, {
      algorithms: [ALGORITHM],

      audience: "codesync-realtime",
    });

    if (
      payload.type !== "websocket" ||
      !payload.sub ||
      typeof payload.exp !== "number" ||
      payload.room_id !== roomId
    ) {
      return reject(
        socket,
        "403 Forbidden"
      );
    }

    if (
      !["owner", "editor", "viewer"].includes(
        payload.role
      )
    ) {
      return reject(
        socket,
        "403 Forbidden"
      );
    }


    // Verify distributed connectivity

    if (!getDistributedSyncStatus().connected) {
      return reject(
        socket,
        "503 Service Unavailable"
      );
    }


    // Restore PostgreSQL snapshot and Redis updates

    try {
      await prepareRoom(roomId);

    } catch (error) {
      console.error(
        `[RESTORE FAILED] Room ${roomId}:`,
        error.message
      );

      return reject(
        socket,
        "503 Service Unavailable"
      );
    }


    // Check shutdown and Redis health again

    if (
      shuttingDown ||
      !getDistributedSyncStatus().connected
    ) {
      return reject(
        socket,
        "503 Service Unavailable"
      );
    }

    if (socket.destroyed || !socket.writable) {
      return;
    }


    // Verify ticket expiry after room recovery

    if (
      payload.exp <=
      Math.floor(Date.now() / 1000)
    ) {
      return reject(
        socket,
        "401 Unauthorized"
      );
    }

    socket.removeListener(
      "error",
      onSocketError
    );

    pendingUpgrades.delete(socket);


    // Accept authenticated connection

    wss.handleUpgrade(
      request,
      socket,
      head,
      (ws) => {
        console.log(
          `[AUTHORIZED] User ${payload.sub} | ` +
          `Room ${roomId} | Role ${payload.role}`
        );

        if (payload.role === "viewer") {
          enforceViewerPermissions(ws);

          console.log(
            `[READ ONLY] Viewer ${payload.sub}`
          );
        }

        setupWSConnection(ws, request, {
          docName: roomId,

          gc: true,
        });

        ws.on("close", () => {
          console.log(
            `[DISCONNECTED] User ${payload.sub}`
          );
        });
      }
    );

  } catch {
    console.log(
      "[REJECTED] Invalid WebSocket request"
    );

    reject(socket, "401 Unauthorized");
  }
});


// Initialize distributed services before listening

async function startServer() {
  try {
    await initializeDistributedSync();

    if (shuttingDown) return;

    await new Promise((resolve, reject) => {
      server.once("error", reject);

      server.listen(PORT, HOST, () => {
        server.removeListener("error", reject);

        resolve();
      });
    });

    const distributed =
      getDistributedSyncStatus();

    console.log("--------------------------------");
    console.log("CodeSync Secure Realtime Server");
    console.log(`Running on ws://${HOST}:${PORT}`);
    console.log(`Instance ID: ${distributed.instanceId}`);
    console.log("JWT Authentication: ENABLED");
    console.log("Viewer Permissions: ENABLED");
    console.log("PostgreSQL Persistence: ENABLED");
    console.log("Automatic Saving: ENABLED");
    console.log("Redis Pub/Sub: ENABLED");
    console.log("Redis Streams: ENABLED");
    console.log("Distributed Recovery: ENABLED");
    console.log("Automatic Write Retries: ENABLED");
    console.log("Periodic Stream Catch-up: ENABLED");
    console.log("Graceful Shutdown: ENABLED");
    console.log("--------------------------------");

  } catch (error) {
    console.error(
      "[SERVER STARTUP FAILED]",
      error.message
    );

    await closeDistributedSync().catch(() => {});

    process.exit(1);
  }
}


// Graceful shutdown

async function gracefulShutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("--------------------------------");
  console.log(`[SHUTDOWN] Received ${signal}`);
  console.log("[SHUTDOWN] Stopping new connections");


  // Prevent indefinite shutdown

  const hardTimeout = setTimeout(() => {
    console.error(
      "[SHUTDOWN] Forced timeout"
    );

    process.exit(1);
  }, 60000);

  try {

    // Stop accepting HTTP connections

    server.close();


    // Close pending WebSocket upgrades

    for (const socket of pendingUpgrades) {
      socket.destroy();
    }

    pendingUpgrades.clear();


    // Disconnect active WebSocket clients

    for (const ws of wss.clients) {
      ws.terminate();
    }

    console.log(
      "[SHUTDOWN] Clients disconnected"
    );


    // Wait for pending room initialization

    const roomsFinished =
      await finishRoomLoads(10000);


    // Flush pending Redis updates

    const queueDrained =
      await drainPendingUpdates(10000);


    // Flush pending PostgreSQL snapshots

    const snapshotsSaved =
      await flushAllSnapshots(15000);


    // Stop automatic snapshot timers

    stopAllSnapshotTimers();


    // Close Redis connections

    const finalDrain =
      await closeDistributedSync();


    // Evaluate shutdown result

    const success =
      roomsFinished &&
      queueDrained &&
      snapshotsSaved &&
      finalDrain;

    console.log(
      "[SHUTDOWN] Room initialization:",
      roomsFinished
        ? "SUCCESS"
        : "INCOMPLETE"
    );

    console.log(
      "[SHUTDOWN] Redis queue:",
      queueDrained && finalDrain
        ? "SUCCESS"
        : "INCOMPLETE"
    );

    console.log(
      "[SHUTDOWN] PostgreSQL snapshots:",
      snapshotsSaved
        ? "SUCCESS"
        : "INCOMPLETE"
    );

    console.log(
      success
        ? "[SHUTDOWN] Completed successfully"
        : "[SHUTDOWN] Completed with errors"
    );

    console.log("--------------------------------");

    clearTimeout(hardTimeout);

    process.exit(success ? 0 : 1);

  } catch (error) {
    console.error(
      "[SHUTDOWN FAILED]",
      error.message
    );

    clearTimeout(hardTimeout);

    process.exit(1);
  }
}


// Register shutdown signals

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});


// Start server

startServer();