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
  closeRedisStream,
} from "./redis-stream.js";

import {
  RECOVERY_ORIGIN,
} from "./recovery-manager.js";

import {
  SNAPSHOT_MERGE_ORIGIN,
} from "./snapshot-coordinator.js";

const activeRooms = new Map();

const REMOTE_ORIGIN = Symbol("redis-remote");


// Initialize distributed synchronization

export async function initializeDistributedSync() {

  await initializeRedisStream();

  try {

    await initializeRedisBridge((roomId, update) => {

      const room = activeRooms.get(roomId);

      if (!room) return;

      try {

        Y.applyUpdate(
          room.doc,
          update,
          REMOTE_ORIGIN
        );

        console.log(`[REMOTE UPDATE] ${roomId}`);

      } catch (error) {

        console.error(
          "[SYNC ERROR]",
          error.message
        );
      }
    });

    console.log("[DISTRIBUTED SYNC] Ready");

  } catch (error) {

    await closeRedisStream();

    throw error;
  }
}


// Register a collaborative room

export function registerRoom(roomId, doc) {

  if (!getRedisBridgeStatus().connected) {
    throw new Error("Redis bridge is unavailable.");
  }

  if (activeRooms.has(roomId)) {

    if (activeRooms.get(roomId).doc !== doc) {
      throw new Error("Room already registered.");
    }

    return;
  }

  const updateHandler = (update, origin) => {

    // Prevent synchronization loops

    if (
      origin === REMOTE_ORIGIN ||
      origin === RECOVERY_ORIGIN ||
      origin === SNAPSHOT_MERGE_ORIGIN
    ) {
      return;
    }

    async function distributeUpdate() {

      // Store the update in Redis Streams

      const eventId = await storeYjsUpdate(
        roomId,
        update,
        INSTANCE_ID
      );

      console.log(
        `[STREAM STORED] ${roomId}: ${eventId}`
      );

      // Broadcast to other server instances

      await publishYjsUpdate(
        roomId,
        update
      );

      console.log(
        `[UPDATE PUBLISHED] ${roomId}`
      );
    }

    distributeUpdate().catch(error => {

      console.error(
        `[DISTRIBUTION FAILED] ${roomId}`,
        error.message
      );
    });
  };

  doc.on("update", updateHandler);

  activeRooms.set(roomId, {
    doc,
    updateHandler,
  });

  console.log(`[ROOM REGISTERED] ${roomId}`);
}


// Unregister a collaborative room

export function unregisterRoom(roomId) {

  const room = activeRooms.get(roomId);

  if (!room) return;

  room.doc.off(
    "update",
    room.updateHandler
  );

  activeRooms.delete(roomId);

  console.log(`[ROOM UNREGISTERED] ${roomId}`);
}


// Get distributed synchronization status

export function getDistributedSyncStatus() {

  return {
    ...getRedisBridgeStatus(),
    activeRooms: activeRooms.size,
  };
}


// Close distributed synchronization

export async function closeDistributedSync() {

  for (const roomId of activeRooms.keys()) {
    unregisterRoom(roomId);
  }

  try {

    await closeRedisBridge();

  } finally {

    await closeRedisStream();
  }

  console.log("[DISTRIBUTED SYNC] Closed");
}