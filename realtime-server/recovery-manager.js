import * as Y from "yjs";

import {
  readYjsUpdates,
} from "./redis-stream.js";

export const RECOVERY_ORIGIN = Symbol(
  "redis-recovery"
);

export async function recoverRoom(
  roomId,
  doc,
  lastEventId = "0-0",
  batchSize = 100
) {

  let cursor = lastEventId;
  let recoveredUpdates = 0;

  while (true) {

    const events = await readYjsUpdates(
      roomId,
      cursor,
      batchSize
    );

    if (events.length === 0) {
      break;
    }

    for (const event of events) {

      Y.applyUpdate(
        doc,
        event.update,
        RECOVERY_ORIGIN
      );

      cursor = event.id;

      recoveredUpdates++;
    }

    if (events.length < batchSize) {
      break;
    }
  }

  return {
    success: true,
    roomId,
    recoveredUpdates,
    lastEventId: cursor,
  };
}