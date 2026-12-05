
import * as Y from "yjs";

import {
  INSTANCE_ID,
  initializeRedisBridge,
  publishYjsUpdate,
  getRedisBridgeStatus,
  closeRedisBridge,
} from "./redis-bridge.js";

import {
  initializeRedisStream,
  storeYjsUpdate,
  readYjsUpdates,
  getRedisStreamStatus,
  closeRedisStream,
} from "./redis-stream.js";

import {
  RECOVERY_ORIGIN,
} from "./recovery-manager.js";

const REMOTE_ORIGIN = Symbol("redis-remote");

const activeRooms = new Map();

const RETRY_INTERVAL = 1000;
const RECOVERY_INTERVAL = 3000;

let retryTimer = null;
let recoveryTimer = null;

let retryRunning = false;
let recoveryRunning = false;
let closing = false;

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));


// Process pending room updates

async function flushRoom(roomId, room) {
  if (room.flushing) return;

  room.flushing = true;

  try {
    while (room.pending.length > 0) {
      const item = room.pending[0];

      // Store before publishing.

      if (!item.eventId) {
        item.eventId = await storeYjsUpdate(
          roomId,
          item.update,
          INSTANCE_ID
        );

        console.log(
          `[STREAM STORED] ${roomId}: ${item.eventId}`
        );
      }

      await publishYjsUpdate(
        roomId,
        item.update
      );

      room.pending.shift();

      console.log(
        `[UPDATE PUBLISHED] ${roomId}`
      );
    }

    room.lastError = null;

  } catch (error) {
    room.lastError = error.message;

    console.error(
      `[UPDATE RETRY PENDING] ${roomId}:`,
      error.message
    );

  } finally {
    room.flushing = false;
  }
}


// Retry queued writes

async function retryPendingUpdates() {
  if (retryRunning) return;

  retryRunning = true;

  try {
    if (!getRedisStreamStatus().connected) {
      return;
    }

    await Promise.all(
      [...activeRooms.entries()].map(
        ([roomId, room]) =>
          flushRoom(roomId, room)
      )
    );

  } finally {
    retryRunning = false;
  }
}


// Recover missed Redis Stream updates

async function recoverMissedUpdates() {
  if (recoveryRunning || closing) return;

  recoveryRunning = true;

  try {
    if (!getRedisStreamStatus().connected) {
      return;
    }

    for (const [roomId, room] of activeRooms) {
      try {
        const events = await readYjsUpdates(
          roomId,
          room.recoveryCursor,
          100
        );

        if (activeRooms.get(roomId) !== room) {
          continue;
        }

        for (const event of events) {
          Y.applyUpdate(
            room.doc,
            event.update,
            RECOVERY_ORIGIN
          );

          room.recoveryCursor = event.id;
        }

        room.recoveryError = null;

        if (events.length > 0) {
          console.log(
            `[STREAM CATCH-UP] ${roomId}: ` +
            `${events.length} events processed`
          );
        }

      } catch (error) {
        room.recoveryError = error.message;

        console.error(
          `[CATCH-UP FAILED] ${roomId}:`,
          error.message
        );
      }
    }

  } finally {
    recoveryRunning = false;
  }
}


// Initialize distributed synchronization

export async function initializeDistributedSync() {
  closing = false;

  await initializeRedisStream();

  try {
    await initializeRedisBridge(
      (roomId, update) => {
        const room = activeRooms.get(roomId);

        if (!room) return;

        try {
          Y.applyUpdate(
            room.doc,
            update,
            REMOTE_ORIGIN
          );

          console.log(
            `[REMOTE UPDATE] ${roomId}`
          );

        } catch (error) {
          console.error(
            "[SYNC ERROR]",
            error.message
          );
        }
      }
    );

    retryTimer = setInterval(
      retryPendingUpdates,
      RETRY_INTERVAL
    );

    recoveryTimer = setInterval(
      recoverMissedUpdates,
      RECOVERY_INTERVAL
    );

    console.log("[DISTRIBUTED SYNC] Ready");
    console.log("[WRITE RETRIES] Enabled");
    console.log("[STREAM CATCH-UP] Enabled");

  } catch (error) {
    await closeRedisStream();
    throw error;
  }
}


// Register collaborative room

export function registerRoom(roomId, doc) {
  if (
    closing ||
    !getRedisBridgeStatus().connected ||
    !getRedisStreamStatus().connected
  ) {
    throw new Error(
      "Distributed synchronization unavailable."
    );
  }

  if (activeRooms.has(roomId)) {
    if (activeRooms.get(roomId).doc !== doc) {
      throw new Error("Room already registered.");
    }

    return;
  }

  const room = {
    doc,
    pending: [],
    flushing: false,
    recoveryCursor: "0-0",
    lastError: null,
    recoveryError: null,
    updateHandler: null,
  };

  room.updateHandler = (update, origin) => {
    if (
      origin === REMOTE_ORIGIN ||
      origin === RECOVERY_ORIGIN
    ) {
      return;
    }

    room.pending.push({
      update: Buffer.from(update),
      eventId: null,
    });

    void flushRoom(roomId, room);
  };

  activeRooms.set(roomId, room);

  doc.on("update", room.updateHandler);

  console.log(`[ROOM REGISTERED] ${roomId}`);
}


// Unregister room

export function unregisterRoom(roomId) {
  const room = activeRooms.get(roomId);

  if (!room) return;

  room.doc.off(
    "update",
    room.updateHandler
  );

  if (room.pending.length > 0) {
    console.warn(
      `[PENDING UPDATES] ${roomId}: ` +
      `${room.pending.length}`
    );
  }

  activeRooms.delete(roomId);

  console.log(`[ROOM UNREGISTERED] ${roomId}`);
}


// Distributed health monitoring

export function getDistributedSyncStatus() {
  const bridge = getRedisBridgeStatus();
  const stream = getRedisStreamStatus();

  let pendingUpdates = 0;
  let failedRooms = 0;

  for (const room of activeRooms.values()) {
    pendingUpdates += room.pending.length;

    if (room.lastError || room.recoveryError) {
      failedRooms++;
    }
  }

  return {
    ...bridge,

    connected:
      !closing &&
      bridge.connected &&
      stream.connected &&
      failedRooms === 0,

    streamConnected: stream.connected,
    activeRooms: activeRooms.size,
    pendingUpdates,
    failedRooms,
    closing,
  };
}


// Drain queued updates before shutdown

export async function drainPendingUpdates(
  timeoutMs = 10000
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const rooms = [...activeRooms.values()];

    const remaining = rooms.reduce(
      (total, room) =>
        total + room.pending.length,
      0
    );

    if (
      remaining === 0 &&
      !rooms.some(room => room.flushing)
    ) {
      console.log("[QUEUE DRAINED]");
      return true;
    }

    void retryPendingUpdates();

    await sleep(250);
  }

  console.error("[QUEUE DRAIN TIMEOUT]");

  return false;
}


// Close distributed synchronization

export async function closeDistributedSync() {
  closing = true;

  clearInterval(retryTimer);
  clearInterval(recoveryTimer);

  retryTimer = null;
  recoveryTimer = null;

  const drained = await drainPendingUpdates();

  for (const roomId of activeRooms.keys()) {
    unregisterRoom(roomId);
  }

  try {
    await closeRedisBridge();

  } finally {
    await closeRedisStream();
  }

  console.log("[DISTRIBUTED SYNC] Closed");

  return drained;
}
