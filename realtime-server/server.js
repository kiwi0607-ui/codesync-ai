import * as decoding from "lib0/decoding";
import http from "node:http";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";
import { setupWSConnection } from "@y/websocket-server/utils";

dotenv.config();

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 1234);
const SECRET = process.env.JWT_SECRET_KEY;
const ALGORITHM = process.env.JWT_ALGORITHM || "HS256";

if (!SECRET) {
  throw new Error("JWT_SECRET_KEY is missing");
}

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json",
  });

  res.end(
    JSON.stringify({
      status: "healthy",
      service: "CodeSync Realtime Server",
    })
  );
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 1024 * 1024,
});

function reject(socket, status) {
  socket.end(
    `HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`
  );
}
function enforceViewerPermissions(ws) {
  const originalEmit = ws.emit;

  ws.emit = function (event, ...args) {
    if (event === "message") {
      try {
        const message = new Uint8Array(args[0]);

        const decoder = decoding.createDecoder(message);

        const messageType = decoding.readVarUint(decoder);

        // Yjs synchronization message
        if (messageType === 0) {
          const syncType = decoding.readVarUint(decoder);

          // Only allow Sync Step 1
          if (syncType !== 0) {
            return false;
          }
        }

        // Allow awareness messages
        else if (messageType !== 1) {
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
server.on("upgrade", (request, socket, head) => {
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

    // Only owners and editors are supported for now.
    // Viewers will be enabled after read-only
    // protocol enforcement is implemented.

    if (!["owner", "editor", "viewer"].includes(payload.role)) {
        return reject(socket, "403 Forbidden");
    }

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
  console.log("--------------------------------");
});