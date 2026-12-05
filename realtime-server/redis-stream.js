
import { createClient } from "redis";

const STREAM_PREFIX = "codesync:yjs:stream:";

const client = createClient({
  url:
    process.env.REDIS_URL ||
    "redis://127.0.0.1:6379",

  socket: {
    connectTimeout: 5000,

    reconnectStrategy: (retries) => {
      return Math.min(
        250 * 2 ** Math.min(retries, 5),
        5000
      );
    },
  },

  disableOfflineQueue: true,
});

client.on("error", (error) => {
  console.error("[REDIS STREAM]", error.message);
});

client.on("reconnecting", () => {
  console.log("[REDIS STREAM] Reconnecting...");
});

client.on("ready", () => {
  console.log("[REDIS STREAM] Ready");
});

function streamKey(roomId) {
  if (
    typeof roomId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(roomId)
  ) {
    throw new Error("Invalid room ID.");
  }

  return `${STREAM_PREFIX}${roomId}`;
}

export async function initializeRedisStream() {
  if (!client.isOpen) {
    await client.connect();
  }

  if (!client.isReady) {
    throw new Error("Redis stream unavailable.");
  }

  console.log("[REDIS STREAM] Connected");
}

export function getRedisStreamStatus() {
  return {
    connected: client.isReady,
    open: client.isOpen,
  };
}

export async function storeYjsUpdate(
  roomId,
  update,
  instanceId
) {
  if (!client.isReady) {
    throw new Error("Redis stream unavailable.");
  }

  if (!(update instanceof Uint8Array)) {
    throw new Error("Invalid binary Yjs update.");
  }

  if (!update.length) {
    throw new Error("Empty Yjs update.");
  }

  return client.xAdd(
    streamKey(roomId),
    "*",
    {
      update: Buffer.from(update).toString("base64"),
      instanceId: String(instanceId),
      timestamp: String(Date.now()),
    }
  );
}

export async function readYjsUpdates(
  roomId,
  afterId = "0-0",
  count = 100
) {
  if (!client.isReady) {
    throw new Error("Redis stream unavailable.");
  }

  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 1000
  ) {
    throw new Error("Invalid batch size.");
  }

  const events = await client.xRange(
    streamKey(roomId),
    `(${afterId}`,
    "+",
    { COUNT: count }
  );

  return events.map(event => ({
    id: event.id,

    update: Buffer.from(
      event.message.update,
      "base64"
    ),

    instanceId: event.message.instanceId,

    timestamp: Number(
      event.message.timestamp
    ),
  }));
}

export async function getStreamLength(roomId) {
  return client.xLen(streamKey(roomId));
}

export async function deleteTestStream(roomId) {
  if (!roomId.startsWith("test-")) {
    throw new Error(
      "Only test streams can be deleted."
    );
  }

  return client.del(streamKey(roomId));
}

export async function closeRedisStream() {
  if (client.isOpen) {
    client.destroy();
  }
}
