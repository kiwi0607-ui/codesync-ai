
import { createClient } from "redis";
import { randomUUID } from "node:crypto";

export const INSTANCE_ID = randomUUID();

const CHANNEL_PREFIX = "codesync:yjs:";

const publisher = createClient({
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

const subscriber = publisher.duplicate();

publisher.on("error", error => {
  console.error("[REDIS PUBLISHER]", error.message);
});

subscriber.on("error", error => {
  console.error("[REDIS SUBSCRIBER]", error.message);
});

publisher.on("reconnecting", () => {
  console.log("[REDIS PUBLISHER] Reconnecting...");
});

subscriber.on("reconnecting", () => {
  console.log("[REDIS SUBSCRIBER] Reconnecting...");
});

publisher.on("ready", () => {
  console.log("[REDIS PUBLISHER] Ready");
});

subscriber.on("ready", () => {
  console.log("[REDIS SUBSCRIBER] Ready");
});

let initialized = false;

export async function initializeRedisBridge(onUpdate) {
  if (initialized) return;

  await publisher.connect();

  try {
    await subscriber.connect();

    await subscriber.pSubscribe(
      `${CHANNEL_PREFIX}*`,

      (message, channel) => {
        try {
          const event = JSON.parse(message);

          if (event.instanceId === INSTANCE_ID) {
            return;
          }

          if (
            event.type !== "yjs_update" ||
            typeof event.roomId !== "string" ||
            typeof event.update !== "string"
          ) {
            return;
          }

          if (
            channel !==
            `${CHANNEL_PREFIX}${event.roomId}`
          ) {
            return;
          }

          const update = Buffer.from(
            event.update,
            "base64"
          );

          onUpdate(event.roomId, update);

        } catch (error) {
          console.error(
            "[REDIS EVENT ERROR]",
            error.message
          );
        }
      }
    );

    initialized = true;

    console.log("[REDIS] Event bridge connected");
    console.log("[INSTANCE]", INSTANCE_ID);

  } catch (error) {
    await closeRedisBridge();
    throw error;
  }
}

export async function publishYjsUpdate(
  roomId,
  update
) {
  if (!initialized || !publisher.isReady) {
    throw new Error(
      "Redis bridge is unavailable."
    );
  }

  const event = {
    type: "yjs_update",
    instanceId: INSTANCE_ID,
    roomId,
    update: Buffer.from(update).toString("base64"),
    timestamp: Date.now(),
  };

  return publisher.publish(
    `${CHANNEL_PREFIX}${roomId}`,
    JSON.stringify(event)
  );
}

export function getRedisBridgeStatus() {
  return {
    connected:
      initialized &&
      publisher.isReady &&
      subscriber.isReady,

    publisherReady: publisher.isReady,
    subscriberReady: subscriber.isReady,

    instanceId: INSTANCE_ID,
  };
}

export async function closeRedisBridge() {
  initialized = false;

  if (subscriber.isOpen) {
    subscriber.destroy();
  }

  if (publisher.isOpen) {
    publisher.destroy();
  }
}
