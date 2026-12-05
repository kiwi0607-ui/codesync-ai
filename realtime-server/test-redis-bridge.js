import assert from "node:assert/strict";
import * as Y from "yjs";

import {
  initializeRedisBridge,
  publishYjsUpdate,
  getRedisBridgeStatus,
  closeRedisBridge,
} from "./redis-bridge.js";

let receivedOwnEvent = false;

try {

  await initializeRedisBridge(() => {
    receivedOwnEvent = true;
  });

  assert.equal(
    getRedisBridgeStatus().connected,
    true
  );

  console.log("PASS: Redis bridge connection");

  const doc = new Y.Doc();

  try {
    doc.getText("monaco").insert(
      0,
      "print('CodeSync AI')"
    );

    const update = Y.encodeStateAsUpdate(doc);

    assert.ok(update.length > 0);

    console.log("PASS: Binary Yjs update");

    const subscribers = await publishYjsUpdate(
      `test-${crypto.randomUUID()}`,
      update
    );

    assert.ok(subscribers >= 1);

    console.log("PASS: Redis event publishing");

    await new Promise(resolve =>
      setTimeout(resolve, 1000)
    );

    assert.equal(receivedOwnEvent, false);

    console.log("PASS: Self-event filtering");

    console.log("\nALL 4 REDIS BRIDGE TESTS PASSED");

  } finally {
    doc.destroy();
  }

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  await closeRedisBridge();
}