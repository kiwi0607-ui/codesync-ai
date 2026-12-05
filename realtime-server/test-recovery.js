import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as Y from "yjs";

import {
  initializeRedisStream,
  storeYjsUpdate,
  deleteTestStream,
  closeRedisStream,
} from "./redis-stream.js";

import {
  recoverRoom,
} from "./recovery-manager.js";

const roomId = `test-${randomUUID()}`;

const serverA = new Y.Doc();
const serverB = new Y.Doc();

const textA = serverA.getText("monaco");
const textB = serverB.getText("monaco");

async function appendCode(code) {

  const stateVector = Y.encodeStateVector(
    serverA
  );

  textA.insert(textA.length, code);

  const update = Y.encodeStateAsUpdate(
    serverA,
    stateVector
  );

  return await storeYjsUpdate(
    roomId,
    update,
    "server-A"
  );
}

try {

  await initializeRedisStream();

  console.log("PASS: Redis connection");

  // Initial document update

  const firstId = await appendCode(
    "a = 10\n"
  );

  const initialRecovery = await recoverRoom(
    roomId,
    serverB
  );

  assert.equal(
    initialRecovery.recoveredUpdates,
    1
  );

  assert.equal(
    textA.toString(),
    textB.toString()
  );

  assert.equal(
    initialRecovery.lastEventId,
    firstId
  );

  console.log("PASS: Initial synchronization");

  // Simulate Server B missing updates

  console.log("\nSimulating missed updates...");

  await appendCode("b = 20\n");
  await appendCode("result = a + b\n");
  await appendCode("print(result)\n");

  assert.notEqual(
    textA.toString(),
    textB.toString()
  );

  console.log("PASS: Missed updates simulated");

  // Recover only the missed updates

  const recovery = await recoverRoom(
    roomId,
    serverB,
    initialRecovery.lastEventId,
    2
  );

  assert.equal(
    recovery.recoveredUpdates,
    3
  );

  console.log("PASS: Missed updates recovered");

  assert.equal(
    textA.toString(),
    textB.toString()
  );

  console.log("PASS: Document consistency");

  // Verify repeated recovery is safe

  const repeatedRecovery = await recoverRoom(
    roomId,
    serverB,
    recovery.lastEventId
  );

  assert.equal(
    repeatedRecovery.recoveredUpdates,
    0
  );

  assert.equal(
    textA.toString(),
    textB.toString()
  );

  console.log("PASS: No duplicate recovery");

  console.log("\nRECOVERED DOCUMENT:");
  console.log(textB.toString());

  console.log("\nALL 6 RECOVERY TESTS PASSED");

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  try {
    await deleteTestStream(roomId);
  } catch (error) {
    console.error("Cleanup:", error.message);
  }

  await closeRedisStream();

  serverA.destroy();
  serverB.destroy();
}