import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import * as Y from "yjs";

import {
  initializeRedisStream,
  storeYjsUpdate,
  readYjsUpdates,
  getStreamLength,
  deleteTestStream,
  closeRedisStream,
} from "./redis-stream.js";

const roomId = `test-${randomUUID()}`;

const sourceDoc = new Y.Doc();
const recoveredDoc = new Y.Doc();

const sourceText = sourceDoc.getText("monaco");

const instanceId = randomUUID();

try {

  await initializeRedisStream();

  console.log("PASS: Redis stream connection");

  sourceText.insert(0, "a = 10\n");

  const firstUpdate = Y.encodeStateAsUpdate(
    sourceDoc
  );

  const firstId = await storeYjsUpdate(
    roomId,
    firstUpdate,
    instanceId
  );

  assert.ok(firstId);

  console.log("PASS: First binary update stored");

  const stateVector = Y.encodeStateVector(
    sourceDoc
  );

  sourceText.insert(
    sourceText.length,
    "print(a)\n"
  );

  const secondUpdate = Y.encodeStateAsUpdate(
    sourceDoc,
    stateVector
  );

  const secondId = await storeYjsUpdate(
    roomId,
    secondUpdate,
    instanceId
  );

  assert.ok(secondId);
  assert.notEqual(firstId, secondId);

  console.log("PASS: Incremental update stored");

  assert.equal(
    await getStreamLength(roomId),
    2
  );

  console.log("PASS: Stream length validation");

  const events = await readYjsUpdates(roomId);

  assert.equal(events.length, 2);

  for (const event of events) {

    Y.applyUpdate(
      recoveredDoc,
      event.update
    );
  }

  assert.equal(
    recoveredDoc.getText("monaco").toString(),
    sourceText.toString()
  );

  console.log("PASS: Complete document recovery");

  const missedUpdates = await readYjsUpdates(
    roomId,
    firstId
  );

  assert.equal(missedUpdates.length, 1);

  assert.equal(
    missedUpdates[0].id,
    secondId
  );

  console.log("PASS: Incremental update retrieval");

  console.log("\nRECOVERED DOCUMENT:");

  console.log(
    recoveredDoc.getText("monaco").toString()
  );

  console.log("\nALL 6 REDIS STREAM TESTS PASSED");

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

  sourceDoc.destroy();
  recoveredDoc.destroy();
}