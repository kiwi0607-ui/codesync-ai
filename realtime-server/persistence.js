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

const SAVE_DELAY = 2000;
const MAX_SAVE_DELAY = 10000;
const RETRY_DELAY = 5000;

setPersistence(null);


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

  function clearTimers() {

    clearTimeout(timer);
    clearTimeout(maxTimer);

    timer = null;
    maxTimer = null;
  }

  function scheduleSave(delay = SAVE_DELAY) {

    clearTimeout(timer);

    timer = setTimeout(() => {

      timer = null;

      save();

    }, delay);

    if (!maxTimer) {

      maxTimer = setTimeout(() => {

        maxTimer = null;

        save();

      }, MAX_SAVE_DELAY);
    }
  }

  async function save() {

    if (saving || !dirty) return;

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

      updateSaveStatus(roomId, "error");

      console.error(
        `[SAVE FAILED] Room ${roomId}:`,
        error.message
      );

      clearTimers();

      scheduleSave(RETRY_DELAY);

    } finally {

      saving = false;

      if (dirty && !timer) {
        scheduleSave();
      }
    }
  }

  function markDirty() {

    dirty = true;

    updateSaveStatus(roomId, "unsaved");

    scheduleSave();
  }

  doc.on("update", markDirty);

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

    // Restore the latest PostgreSQL snapshot.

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

      // Prevent duplicate text restoration across servers.

      throw new Error(
        "Legacy snapshot requires migration before distributed recovery."
      );

    } else {

      updateSaveStatus(roomId, "idle", {
        lastSavedAt: null,
      });

      console.log(`[NEW ROOM] ${roomId}`);
    }


    // Track changes received during recovery.

    doc.on("update", trackRecoveryUpdate);


    // Register before recovery to receive live Redis updates.

    registerRoom(roomId, doc);


    // Recover historical Redis Stream updates.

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


    // Stop temporary recovery tracking.

    doc.off("update", trackRecoveryUpdate);


    // Enable automatic PostgreSQL persistence.

    const markDirty = enableAutoSave(
      roomId,
      doc
    );


    // Save if recovery introduced new document changes.

    if (recoveryChanged) {

      markDirty();

      console.log(
        `[RECOVERY SAVE SCHEDULED] ${roomId}`
      );
    }

    console.log(`[ROOM READY] ${roomId}`);

    return doc;

  } catch (error) {

    // Clean up failed room initialization.

    doc.off("update", trackRecoveryUpdate);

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