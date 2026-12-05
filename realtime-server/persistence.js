import * as Y from "yjs";

import {
  registerRoom,
  unregisterRoom,
} from "./distributed-sync.js";

import {
  recoverRoom,
} from "./recovery-manager.js";

import {
  saveCoordinatedSnapshot,
} from "./snapshot-coordinator.js";

import {
  getYDoc,
  docs,
  setPersistence,
} from "@y/websocket-server/utils";

const roomLoads = new Map();
const roomSaveStates = new Map();
const roomSaveControllers = new Map();

const SAVE_DELAY = 2000;
const MAX_SAVE_DELAY = 10000;
const RETRY_DELAY = 5000;

let stopping = false;

setPersistence(null);

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));


// Update room save status

function updateSaveStatus(roomId, status, extra = {}) {
  const previous = roomSaveStates.get(roomId) || {};

  roomSaveStates.set(roomId, {
    ...previous,
    ...extra,
    status,
    updatedAt: new Date().toISOString(),
  });
}


// Get room save status

export function getRoomSaveStatus(roomId) {
  return roomSaveStates.get(roomId) || {
    status: "waiting",
    lastSavedAt: null,
  };
}


// Communicate with PostgreSQL through FastAPI

async function snapshotRequest(roomId, options = {}) {
  const backendUrl =
    process.env.BACKEND_URL ||
    "http://127.0.0.1:8000";

  const secret = process.env.INTERNAL_API_SECRET;

  if (!secret) {
    throw new Error("INTERNAL_API_SECRET is missing");
  }

  const response = await fetch(
    `${backendUrl}/internal/snapshots/${encodeURIComponent(roomId)}`,
    {
      ...options,

      headers: {
        "Content-Type": "application/json",
        "X-Internal-Secret": secret,
      },

      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    const error = new Error(
      `Snapshot API failed: ${response.status}`
    );

    error.status = response.status;

    throw error;
  }

  return response.json();
}


// Enable automatic PostgreSQL snapshot saving

function enableAutoSave(roomId, doc) {
  let timer = null;
  let maxTimer = null;
  let saving = false;
  let dirty = false;
  let stopped = false;
  let flushing = false;
  let retryAt = 0;

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(maxTimer);

    timer = null;
    maxTimer = null;
  }

  function scheduleSave(delay = SAVE_DELAY) {
    if (stopped || flushing) return;

    clearTimeout(timer);

    timer = setTimeout(() => {
      timer = null;
      void save();
    }, delay);

    if (!maxTimer) {
      maxTimer = setTimeout(() => {
        maxTimer = null;
        void save();
      }, MAX_SAVE_DELAY);
    }
  }

  async function save() {
    if (saving || !dirty || stopped) return;

    clearTimers();

    saving = true;
    dirty = false;

    updateSaveStatus(roomId, "saving");

    try {
      const snapshot = await saveCoordinatedSnapshot(
        roomId,
        doc,
        snapshotRequest
      );

      retryAt = 0;

      updateSaveStatus(
        roomId,
        dirty ? "unsaved" : "saved",
        {
          lastSavedAt: snapshot.created_at,
          snapshotId: snapshot.id,
        }
      );

      console.log(`[SAVED] Room ${roomId}`);

    } catch (error) {
      dirty = true;
      retryAt = Date.now() + RETRY_DELAY;

      updateSaveStatus(roomId, "error");

      console.error(
        `[SAVE FAILED] Room ${roomId}:`,
        error.message
      );

      clearTimers();

      scheduleSave(RETRY_DELAY);

    } finally {
      saving = false;

      if (dirty && !timer && !stopped && !flushing) {
        scheduleSave(
          Math.max(
            SAVE_DELAY,
            retryAt - Date.now()
          )
        );
      }
    }
  }

  function markDirty() {
    if (stopped) return;

    dirty = true;

    updateSaveStatus(roomId, "unsaved");

    scheduleSave();
  }

  doc.on("update", markDirty);


  // Register snapshot shutdown controller

  roomSaveControllers.set(roomId, {
    async flush(timeoutMs = 15000) {
      const deadline = Date.now() + timeoutMs;

      flushing = true;

      clearTimers();

      try {
        while (Date.now() < deadline) {
          if (!saving && !dirty) {
            return true;
          }

          if (
            !saving &&
            dirty &&
            Date.now() >= retryAt
          ) {
            void save();
          }

          await sleep(250);
        }

        return !saving && !dirty;

      } finally {
        flushing = false;

        if (dirty && !stopped) {
          scheduleSave(
            Math.max(
              SAVE_DELAY,
              retryAt - Date.now()
            )
          );
        }
      }
    },

    stop() {
      stopped = true;

      clearTimers();

      doc.off("update", markDirty);
    },
  });

  return markDirty;
}


// Restore PostgreSQL snapshot and Redis updates

async function loadRoom(roomId) {
  updateSaveStatus(roomId, "waiting");

  const snapshot = await snapshotRequest(roomId);

  const doc = getYDoc(roomId);

  let recoveryChanged = false;

  function trackRecoveryUpdate() {
    recoveryChanged = true;
  }

  try {

    // Restore the latest PostgreSQL snapshot

    if (snapshot?.yjs_state) {
      const binaryState = Buffer.from(
        snapshot.yjs_state,
        "base64"
      );

      Y.applyUpdate(doc, binaryState);

      updateSaveStatus(roomId, "saved", {
        lastSavedAt: snapshot.created_at,
        snapshotId: snapshot.id,
      });

      console.log(`[RESTORED] Room ${roomId}`);

    } else if (snapshot?.code_content) {

      throw new Error(
        "Legacy snapshot requires migration before distributed recovery."
      );

    } else {
      updateSaveStatus(roomId, "idle", {
        lastSavedAt: null,
      });

      console.log(`[NEW ROOM] ${roomId}`);
    }


    // Track changes received during recovery

    doc.on("update", trackRecoveryUpdate);


    // Register before recovery to receive live updates

    registerRoom(roomId, doc);


    // Recover historical Redis Stream updates

    console.log(`[RECOVERY STARTED] ${roomId}`);

    const recovery = await recoverRoom(
      roomId,
      doc,
      "0-0"
    );

    console.log(
      `[ROOM RECOVERED] ${roomId}: ` +
      `${recovery.recoveredUpdates} updates`
    );

    console.log(
      `[RECOVERY CURSOR] ${recovery.lastEventId}`
    );


    // Stop temporary recovery tracking

    doc.off("update", trackRecoveryUpdate);


    // Enable automatic PostgreSQL persistence

    const markDirty = enableAutoSave(
      roomId,
      doc
    );


    // Save if recovery introduced new changes

    if (recoveryChanged) {
      markDirty();

      console.log(
        `[RECOVERY SAVE SCHEDULED] ${roomId}`
      );
    }

    console.log(`[ROOM READY] ${roomId}`);

    return doc;

  } catch (error) {

    // Clean up failed room initialization

    doc.off("update", trackRecoveryUpdate);

    const controller =
      roomSaveControllers.get(roomId);

    if (controller) {
      controller.stop();
      roomSaveControllers.delete(roomId);
    }

    unregisterRoom(roomId);

    docs.delete(roomId);

    doc.destroy();

    updateSaveStatus(roomId, "error");

    console.error(
      `[ROOM LOAD FAILED] ${roomId}:`,
      error.message
    );

    throw error;
  }
}


// Prevent duplicate concurrent room initialization

export async function prepareRoom(roomId) {
  if (stopping) {
    throw new Error(
      "Server is shutting down."
    );
  }

  if (!roomLoads.has(roomId)) {
    const loading = loadRoom(roomId).catch(error => {
      roomLoads.delete(roomId);

      updateSaveStatus(roomId, "error");

      throw error;
    });

    roomLoads.set(roomId, loading);
  }

  return roomLoads.get(roomId);
}


// Wait for pending room initialization

export async function finishRoomLoads(
  timeoutMs = 10000
) {
  stopping = true;

  console.log("[ROOM LOAD FLUSH] Started");

  let timeout;

  try {
    return await Promise.race([
      Promise.allSettled(
        [...roomLoads.values()]
      ).then(results =>
        results.every(
          result => result.status === "fulfilled"
        )
      ),

      new Promise(resolve => {
        timeout = setTimeout(
          () => resolve(false),
          timeoutMs
        );
      }),
    ]);

  } finally {
    clearTimeout(timeout);
  }
}


// Flush all pending PostgreSQL snapshots

export async function flushAllSnapshots(
  timeoutMs = 15000
) {
  console.log("[SNAPSHOT FLUSH] Started");

  const results = await Promise.allSettled(
    [...roomSaveControllers.entries()].map(
      async ([roomId, controller]) => {
        const saved = await controller.flush(
          timeoutMs
        );

        console.log(
          `[SNAPSHOT FLUSH] ${roomId}: ${
            saved ? "SUCCESS" : "TIMEOUT"
          }`
        );

        return saved;
      }
    )
  );

  return results.every(
    result =>
      result.status === "fulfilled" &&
      result.value === true
  );
}


// Stop all automatic snapshot timers

export function stopAllSnapshotTimers() {
  for (
    const controller of roomSaveControllers.values()
  ) {
    controller.stop();
  }

  roomSaveControllers.clear();

  console.log("[SNAPSHOT TIMERS] Stopped");
}