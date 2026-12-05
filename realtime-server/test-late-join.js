import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as Y from "yjs";

import {
  initializeRedisStream,
  storeYjsUpdate,
  getStreamLength,
  deleteTestStream,
  closeRedisStream,
} from "./redis-stream.js";

import {
  recoverRoom,
} from "./recovery-manager.js";

const roomId = `test-${randomUUID()}`;

const serverA = new Y.Doc();
const serverB = new Y.Doc();
const serverC = new Y.Doc();

const textA = serverA.getText("monaco");
const textB = serverB.getText("monaco");
const textC = serverC.getText("monaco");

async function appendCode(doc, code, instanceId) {

  const text = doc.getText("monaco");

  const stateVector = Y.encodeStateVector(doc);

  text.insert(text.length, code);

  const update = Y.encodeStateAsUpdate(
    doc,
    stateVector
  );

  return await storeYjsUpdate(
    roomId,
    update,
    instanceId
  );
}

try {

  await initializeRedisStream();

  console.log("PASS: Redis connection");

  // Server A creates the original document

  await appendCode(
    serverA,
    "def add(a, b):\n",
    "server-A"
  );

  await appendCode(
    serverA,
    "    return a + b\n",
    "server-A"
  );

  await appendCode(
    serverA,
    "\nprint(add(10, 20))\n",
    "server-A"
  );

  assert.equal(
    await getStreamLength(roomId),
    3
  );

  console.log("PASS: Original document stored");

  // Server B joins the existing room

  assert.equal(textB.toString(), "");

  const recoveryB = await recoverRoom(
    roomId,
    serverB
  );

  assert.equal(
    recoveryB.recoveredUpdates,
    3
  );

  assert.equal(
    textB.toString(),
    textA.toString()
  );

  console.log("PASS: Late-joining Server B synchronized");

  // Server B contributes another update

  await appendCode(
    serverB,
    "# Developed collaboratively\n",
    "server-B"
  );

  assert.equal(
    await getStreamLength(roomId),
    4
  );

  console.log("PASS: New server update stored");

  // Server A recovers the latest update

  await recoverRoom(
    roomId,
    serverA
  );

  assert.equal(
    textA.toString(),
    textB.toString()
  );

  console.log("PASS: Original server synchronized");

  // Server C joins after all previous changes

  assert.equal(textC.toString(), "");

  const recoveryC = await recoverRoom(
    roomId,
    serverC,
    "0-0",
    2
  );

  assert.equal(
    recoveryC.recoveredUpdates,
    4
  );

  assert.equal(
    textC.toString(),
    textA.toString()
  );

  assert.equal(
    textC.toString(),
    textB.toString()
  );

  console.log("PASS: All three servers consistent");

  console.log("\nFINAL DOCUMENT:");
  console.log(textC.toString());

  console.log(
    "\nALL 6 LATE-JOIN TESTS PASSED"
  );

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
  serverC.destroy();
}