import * as Y from "yjs";

import {
  initializeDistributedSync,
  registerRoom,
  closeDistributedSync,
} from "./distributed-sync.js";

const role = process.argv[2];

const roomId = "distributed-test-room";

const doc = new Y.Doc();

const text = doc.getText("monaco");

try {

  if (!["sender", "receiver"].includes(role)) {
    throw new Error("Specify sender or receiver.");
  }

  await initializeDistributedSync();

  registerRoom(roomId, doc);

  if (role === "receiver") {

    console.log("Waiting for remote updates...");

    const received = new Promise((resolve, reject) => {

      const timeout = setTimeout(() => {
        reject(new Error("No update received."));
      }, 120000);

      text.observe(() => {

        console.log(
          "Received code:",
          text.toString()
        );

        if (
          text.toString() ===
          "print('Hello Distributed CodeSync AI')"
        ) {
          clearTimeout(timeout);
          resolve();
        }
      });
    });

    await received;

    console.log("PASS: Remote Yjs synchronization");

  } else {

    text.insert(
      0,
      "print('Hello Distributed CodeSync AI')"
    );

    console.log("Published code:", text.toString());

    await new Promise(resolve =>
      setTimeout(resolve, 2000)
    );
  }

} catch (error) {

  console.error("FAIL:", error.message);

  process.exitCode = 1;

} finally {

  await closeDistributedSync();

  doc.destroy();
}