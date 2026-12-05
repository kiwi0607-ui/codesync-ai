import * as Y from "yjs";
import assert from "node:assert/strict";

import {
  initializeDistributedSync,
  registerRoom,
  closeDistributedSync,
} from "./distributed-sync.js";

const role = process.argv[2];

const roomId = "bidirectional-test-room";

const doc = new Y.Doc();
const text = doc.getText("monaco");

const sleep = (ms) =>
  new Promise(resolve => setTimeout(resolve, ms));

let updateCount = 0;

try {

  assert.ok(
    ["A", "B"].includes(role),
    "Specify A or B."
  );

  await initializeDistributedSync();

  registerRoom(roomId, doc);

  doc.on("update", () => {
    updateCount++;

    console.log(
      `Update ${updateCount}:`,
      JSON.stringify(text.toString())
    );
  });

  console.log(`Server ${role} ready.`);
  console.log("Waiting 15 seconds before editing...");

  await sleep(15000);

  if (role === "A") {

    text.insert(
      text.length,
      "# Developer A\n"
    );

  } else {

    text.insert(
      text.length,
      "# Developer B\n"
    );
  }

  console.log("Local update published.");

  const deadline = Date.now() + 30000;

  while (Date.now() < deadline) {

    const content = text.toString();

    if (
      content.includes("# Developer A\n") &&
      content.includes("# Developer B\n")
    ) {
      break;
    }

    await sleep(250);
  }

  const finalCode = text.toString();

  assert.ok(
    finalCode.includes("# Developer A\n")
  );

  assert.ok(
    finalCode.includes("# Developer B\n")
  );

  console.log("PASS: Both edits preserved");

  assert.equal(
    finalCode.split("# Developer A\n").length - 1,
    1
  );

  assert.equal(
    finalCode.split("# Developer B\n").length - 1,
    1
  );

  console.log("PASS: No duplicate content");

  const previousCount = updateCount;

  await sleep(3000);

  assert.equal(updateCount, previousCount);

  console.log("PASS: No repeated document updates");

  console.log("\nFINAL DOCUMENT:");
  console.log(finalCode);

  console.log("Total document updates:", updateCount);

  console.log(
    `\nALL BIDIRECTIONAL TESTS PASSED - SERVER ${role}`
  );

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  await closeDistributedSync();

  doc.destroy();
}