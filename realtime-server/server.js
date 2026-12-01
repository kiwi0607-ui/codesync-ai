
import * as decoding from "lib0/decoding";
import http from "node:http";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";
import { setupWSConnection } from "@y/websocket-server/utils";
import {
  prepareRoom,
  getRoomSaveStatus
} from "./persistence.js";

dotenv.config();

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 1234);
const SECRET = process.env.JWT_SECRET_KEY;
const ALGORITHM = process.env.JWT_ALGORITHM || "HS256";

if (!SECRET) {
  throw new Error("JWT_SECRET_KEY is missing");
}

if (!process.env.INTERNAL_API_SECRET) {
  throw new Error("INTERNAL_API_SECRET is missing");
}


const server = http.createServer((req, res) => {
  const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
  ];

  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization");
  res.setHeader("Content-Type", "application/json");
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
        error: "Method not allowed"
      });
    }

    if (url.pathname.startsWith("/save-status/")) {
      const roomId = decodeURIComponent(
        url.pathname.slice("/save-status/".length)
      );

      const authorization =
        req.headers.authorization || "";

      if (!authorization.startsWith("Bearer ")) {
        return respond(401, {
          error: "Authentication required"
        });
      }

      const ticket = authorization.slice(7);

      let payload;

      try {
        payload = jwt.verify(ticket, SECRET, {
          algorithms: [ALGORITHM],
          audience: "codesync-realtime"
        });
      } catch {
        return respond(401, {
          error: "Invalid or expired ticket"
        });
      }

      if (
        payload.type !== "websocket" ||
        !payload.sub ||
        typeof payload.exp !== "number" ||
        payload.room_id !== roomId ||
        !["owner", "editor", "viewer"].includes(payload.role)
      ) {
        return respond(403, {
          error: "Access denied"
        });
      }

      return respond(200, {
        roomId,
        ...getRoomSaveStatus(roomId)
      });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      return respond(200, {
        status: "healthy",
        service: "CodeSync Realtime Server",
        persistence: "PostgreSQL enabled",
        saveStatusAPI: "enabled"
      });
    }

    return respond(404, {
      error: "Not found"
    });

  } catch {
    return respond(400, {
      error: "Invalid request"
    });
  }
});


const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 1024 * 1024,
});

function reject(socket, status) {
  if (!socket.destroyed) {
    socket.end(
      `HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`
    );
  }
}

function enforceViewerPermissions(ws) {
  const originalEmit = ws.emit;

  ws.emit = function (event, ...args) {
    if (event === "message") {
      try {
        const message = new Uint8Array(args[0]);

        const decoder = decoding.createDecoder(message);

        const messageType = decoding.readVarUint(decoder);

        if (messageType === 0) {
          const syncType = decoding.readVarUint(decoder);

          if (syncType !== 0) {
            return false;
          }
        } else if (messageType !== 1) {
          return false;
        }
      } catch {
        console.log("[BLOCKED] Invalid viewer message");
        return false;
      }
    }

    return originalEmit.call(this, event, ...args);
  };
}

server.on("upgrade", async (request, socket, head) => {
  const onSocketError = () => socket.destroy();

  socket.on("error", onSocketError);

  try {
    const url = new URL(
      request.url,
      `http://${HOST}:${PORT}`
    );

    const roomId = decodeURIComponent(
      url.pathname.slice(1)
    );

    const ticket = url.searchParams.get("ticket");

    if (!ticket) {
      return reject(socket, "401 Unauthorized");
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
      return reject(socket, "403 Forbidden");
    }

    if (!["owner", "editor", "viewer"].includes(payload.role)) {
      return reject(socket, "403 Forbidden");
    }

    // Restore the room before accepting connections.
    try {
      await prepareRoom(roomId);
    } catch (error) {
      console.error(
        `[RESTORE FAILED] Room ${roomId}:`,
        error.message
      );

      return reject(socket, "503 Service Unavailable");
    }

    if (socket.destroyed || !socket.writable) {
      return;
    }

    // Check that the ticket did not expire during restoration.
    if (payload.exp <= Math.floor(Date.now() / 1000)) {
      return reject(socket, "401 Unauthorized");
    }

    socket.removeListener("error", onSocketError);

    wss.handleUpgrade(
      request,
      socket,
      head,
      (ws) => {
        console.log(
          `[AUTHORIZED] User ${payload.sub} | Room ${roomId} | Role ${payload.role}`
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
    console.log("[REJECTED] Invalid WebSocket request");

    reject(socket, "401 Unauthorized");
  }
});

server.listen(PORT, HOST, () => {
  console.log("--------------------------------");
  console.log("CodeSync Secure Realtime Server");
  console.log(`Running on ws://${HOST}:${PORT}`);
  console.log("JWT Authentication: ENABLED");
  console.log("Viewer Permissions: ENABLED");
  console.log("PostgreSQL Persistence: ENABLED");
  console.log("Automatic Saving: ENABLED");
  console.log("--------------------------------");
});
