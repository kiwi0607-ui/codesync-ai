import * as Y from "yjs";

export const SNAPSHOT_MERGE_ORIGIN = Symbol(
  "snapshot-merge"
);

const MAX_ATTEMPTS = 3;

export async function saveCoordinatedSnapshot(
  roomId,
  doc,
  snapshotRequest
) {

  for (
    let attempt = 1;
    attempt <= MAX_ATTEMPTS;
    attempt++
  ) {

    // Retrieve the latest PostgreSQL snapshot.

    const latest = await snapshotRequest(roomId);

    // Merge the stored document with local changes.

    if (latest?.yjs_state) {

      const binaryState = Buffer.from(
        latest.yjs_state,
        "base64"
      );

      Y.applyUpdate(
        doc,
        binaryState,
        SNAPSHOT_MERGE_ORIGIN
      );

    } else if (latest?.code_content) {

      throw new Error(
        "Legacy snapshot requires migration."
      );
    }

    // Generate the merged snapshot.

    const code = doc.getText("monaco").toString();

    const state = Y.encodeStateAsUpdate(doc);

    try {

      const snapshot = await snapshotRequest(
        roomId,
        {
          method: "POST",

          body: JSON.stringify({
            code_content: code,

            yjs_state: Buffer.from(
              state
            ).toString("base64"),

            expected_snapshot_id:
              latest?.id ?? null
          })
        }
      );

      console.log(
        `[SNAPSHOT SAVED] Room ${roomId}`
      );

      return snapshot;

    } catch (error) {

      if (error.status !== 409) {
        throw error;
      }

      console.warn(
        `[SNAPSHOT CONFLICT] Room ${roomId}, ` +
        `attempt ${attempt}/${MAX_ATTEMPTS}`
      );

      if (attempt === MAX_ATTEMPTS) {
        throw error;
      }
    }
  }

  throw new Error(
    "Snapshot coordination failed."
  );
}