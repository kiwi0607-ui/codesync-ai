
import * as Y from "yjs";

import {
  getYDoc,
  docs,
  setPersistence
} from "@y/websocket-server/utils";

const roomLoads = new Map();
const roomSaveStates = new Map();

const SAVE_DELAY = 2000;
const MAX_SAVE_DELAY = 10000;
const RETRY_DELAY = 5000;

setPersistence(null);

function updateSaveStatus(roomId, status, extra = {}) {
  const previous = roomSaveStates.get(roomId) || {};

  roomSaveStates.set(roomId, {
    ...previous,
    ...extra,
    status,
    updatedAt: new Date().toISOString()
  });
}

export function getRoomSaveStatus(roomId) {
  return roomSaveStates.get(roomId) || {
    status: "waiting",
    lastSavedAt: null
  };
}

async function snapshotRequest(roomId, options = {}) {
  const backendUrl =
    process.env.BACKEND_URL || "http://127.0.0.1:8000";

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
        "X-Internal-Secret": secret
      },
      signal: AbortSignal.timeout(10000)
    }
  );

  if (!response.ok) {
    throw new Error(
      `Snapshot API failed: ${response.status}`
    );
  }

  return response.json();
}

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
      const code = doc.getText("monaco").toString();

      const state = Y.encodeStateAsUpdate(doc);

      const snapshot = await snapshotRequest(roomId, {
        method: "POST",
        body: JSON.stringify({
          code_content: code,
          yjs_state: Buffer.from(state).toString("base64")
        })
      });

      updateSaveStatus(
        roomId,
        dirty ? "unsaved" : "saved",
        {
          lastSavedAt: snapshot.created_at,
          snapshotId: snapshot.id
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

  doc.on("update", () => {
    dirty = true;

    updateSaveStatus(roomId, "unsaved");

    scheduleSave();
  });

  return () => {
    dirty = true;
    updateSaveStatus(roomId, "unsaved");
    scheduleSave();
  };
}

async function loadRoom(roomId) {
  updateSaveStatus(roomId, "waiting");

  const snapshot = await snapshotRequest(roomId);

  const doc = getYDoc(roomId);

  try {
    let legacyRestore = false;

    if (snapshot?.yjs_state) {
      const binaryState = Buffer.from(
        snapshot.yjs_state,
        "base64"
      );

      Y.applyUpdate(doc, binaryState);

      updateSaveStatus(roomId, "saved", {
        lastSavedAt: snapshot.created_at
      });

      console.log(`[RESTORED] Room ${roomId}`);

    } else if (snapshot?.code_content) {
      doc.getText("monaco").insert(
        0,
        snapshot.code_content
      );

      legacyRestore = true;

      updateSaveStatus(roomId, "unsaved");

      console.log(`[RESTORED TEXT] Room ${roomId}`);

    } else {
      updateSaveStatus(roomId, "idle", {
        lastSavedAt: null
      });

      console.log(`[NEW ROOM] ${roomId}`);
    }

    const markDirty = enableAutoSave(roomId, doc);

    if (legacyRestore) {
      markDirty();
    }

    return doc;

  } catch (error) {
    docs.delete(roomId);
    doc.destroy();

    updateSaveStatus(roomId, "error");

    throw error;
  }
}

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
