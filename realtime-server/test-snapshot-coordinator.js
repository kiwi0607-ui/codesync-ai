import assert from "node:assert/strict";
import * as Y from "yjs";

import {
  saveCoordinatedSnapshot,
} from "./snapshot-coordinator.js";

const roomId = "test-snapshot-room";

const serverA = new Y.Doc();
const serverB = new Y.Doc();
const serverC = new Y.Doc();

let latestSnapshot = null;
let snapshotId = 0;
let conflictCount = 0;
let simulateConflict = false;

function createSnapshot(doc) {

  return {
    id: ++snapshotId,
    room_id: roomId,

    code_content: doc
      .getText("monaco")
      .toString(),

    yjs_state: Buffer.from(
      Y.encodeStateAsUpdate(doc)
    ).toString("base64"),

    created_at: new Date().toISOString(),
  };
}

async function snapshotRequest(
  requestedRoomId,
  options = {}
) {

  assert.equal(requestedRoomId, roomId);

  // Simulate GET request.

  if (options.method !== "POST") {
    return latestSnapshot
      ? { ...latestSnapshot }
      : null;
  }

  const data = JSON.parse(options.body);

  // Simulate another server saving first.

  if (simulateConflict) {

    simulateConflict = false;

    const competingDoc = new Y.Doc();

    if (latestSnapshot?.yjs_state) {

      Y.applyUpdate(
        competingDoc,
        Buffer.from(
          latestSnapshot.yjs_state,
          "base64"
        )
      );
    }

    const text = competingDoc.getText("monaco");

    text.insert(
      text.length,
      "# Concurrent server update\n"
    );

    latestSnapshot = createSnapshot(
      competingDoc
    );

    competingDoc.destroy();
  }

  // Simulate backend version validation.

  const currentId = latestSnapshot?.id ?? null;

  if (data.expected_snapshot_id !== currentId) {

    conflictCount++;

    const error = new Error(
      "Snapshot conflict"
    );

    error.status = 409;

    throw error;
  }

  latestSnapshot = {
    id: ++snapshotId,
    room_id: roomId,
    code_content: data.code_content,
    yjs_state: data.yjs_state,
    created_at: new Date().toISOString(),
  };

  return { ...latestSnapshot };
}

try {

  const textA = serverA.getText("monaco");
  const textB = serverB.getText("monaco");

  // Test 1: Initial snapshot.

  textA.insert(0, "a = 10\n");

  const firstSnapshot =
    await saveCoordinatedSnapshot(
      roomId,
      serverA,
      snapshotRequest
    );

  assert.equal(firstSnapshot.id, 1);

  console.log(
    "PASS: Initial snapshot created"
  );

  // Test 2: Restore existing state.

  Y.applyUpdate(
    serverB,
    Buffer.from(
      firstSnapshot.yjs_state,
      "base64"
    )
  );

  assert.equal(
    textB.toString(),
    textA.toString()
  );

  console.log(
    "PASS: Existing snapshot restored"
  );

  // Test 3: Independent server changes.

  textA.insert(
    textA.length,
    "# Developer A\n"
  );

  textB.insert(
    textB.length,
    "# Developer B\n"
  );

  await saveCoordinatedSnapshot(
    roomId,
    serverA,
    snapshotRequest
  );

  const mergedSnapshot =
    await saveCoordinatedSnapshot(
      roomId,
      serverB,
      snapshotRequest
    );

  assert.ok(
    mergedSnapshot.code_content.includes(
      "# Developer A"
    )
  );

  assert.ok(
    mergedSnapshot.code_content.includes(
      "# Developer B"
    )
  );

  console.log(
    "PASS: Independent server changes merged"
  );

  // Test 4: Simulate a version conflict.

  textB.insert(
    textB.length,
    "print(a)\n"
  );

  simulateConflict = true;

  const recoveredSnapshot =
    await saveCoordinatedSnapshot(
      roomId,
      serverB,
      snapshotRequest
    );

  assert.equal(conflictCount, 1);

  console.log(
    "PASS: Snapshot conflict detected"
  );

  // Test 5: Automatic retry and merge.

  assert.ok(
    recoveredSnapshot.code_content.includes(
      "# Concurrent server update"
    )
  );

  assert.ok(
    recoveredSnapshot.code_content.includes(
      "print(a)"
    )
  );

  console.log(
    "PASS: Automatic conflict recovery"
  );

  // Test 6: Restore final binary state.

  Y.applyUpdate(
    serverC,
    Buffer.from(
      recoveredSnapshot.yjs_state,
      "base64"
    )
  );

  const finalCode = serverC
    .getText("monaco")
    .toString();

  assert.equal(
    finalCode,
    recoveredSnapshot.code_content
  );

  for (const expected of [
    "a = 10",
    "# Developer A",
    "# Developer B",
    "# Concurrent server update",
    "print(a)",
  ]) {
    assert.ok(finalCode.includes(expected));
  }

  console.log(
    "PASS: Final document consistency"
  );

  console.log("\nFINAL DOCUMENT:");
  console.log(finalCode);

  console.log(
    "Total conflicts resolved:",
    conflictCount
  );

  console.log(
    "\nALL 6 SNAPSHOT COORDINATOR TESTS PASSED"
  );

} catch (error) {

  console.error("FAIL:", error.message);

  process.exitCode = 1;

} finally {

  serverA.destroy();
  serverB.destroy();
  serverC.destroy();
}