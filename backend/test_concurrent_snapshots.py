import base64
import threading

from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor

from fastapi import HTTPException
from sqlalchemy import select, delete

from app.main import app
from app.database import SessionLocal
from app.models.user import User
from app.models.room import Room
from app.models.snapshot import Snapshot

from app.schemas.snapshot import SnapshotCreate

from app.services.snapshot_service import (
    save_snapshot,
    get_latest_snapshot,
)


ROOM_ID = str(uuid4())
ROOM_NAME = f"Concurrency Test {ROOM_ID[:8]}"

passed = 0


def report(message):
    global passed
    passed += 1
    print(f"PASS: {message}")


def make_payload(code, expected_id):
    return SnapshotCreate(
        code_content=code,
        yjs_state=base64.b64encode(
            code.encode("utf-8")
        ).decode("ascii"),
        expected_snapshot_id=expected_id,
    )


def create_test_room():

    with SessionLocal() as db:

        user = db.execute(
            select(User).limit(1)
        ).scalar_one_or_none()

        if user is None:
            raise RuntimeError(
                "No registered user found."
            )

        room = Room(
            id=ROOM_ID,
            name=ROOM_NAME,
            owner_id=user.id,
            language="python",
        )

        db.add(room)
        db.commit()

    report("Isolated test room created")


def concurrent_save(code, expected_id, barrier):

    with SessionLocal() as db:

        barrier.wait(timeout=10)

        try:

            snapshot = save_snapshot(
                db,
                ROOM_ID,
                make_payload(code, expected_id),
            )

            return {
                "status": 200,
                "id": snapshot.id,
                "code": code,
            }

        except HTTPException as error:

            return {
                "status": error.status_code,
                "detail": error.detail,
                "code": code,
            }


def cleanup():

    with SessionLocal() as db:

        db.execute(
            delete(Snapshot).where(
                Snapshot.room_id == ROOM_ID
            )
        )

        db.execute(
            delete(Room).where(
                Room.id == ROOM_ID
            )
        )

        db.commit()

    print("Test data cleaned up successfully")


def run_tests():

    create_test_room()

    # TEST 2: Initial snapshot

    with SessionLocal() as db:

        initial = save_snapshot(
            db,
            ROOM_ID,
            make_payload("a = 10", None),
        )

        initial_id = initial.id

    report("Initial PostgreSQL snapshot created")

    # TEST 3: Simultaneous writes

    barrier = threading.Barrier(2)

    with ThreadPoolExecutor(
        max_workers=2
    ) as executor:

        future_a = executor.submit(
            concurrent_save,
            "a = 10\n# Developer A",
            initial_id,
            barrier,
        )

        future_b = executor.submit(
            concurrent_save,
            "a = 10\n# Developer B",
            initial_id,
            barrier,
        )

        result_a = future_a.result()
        result_b = future_b.result()

    print("\nSERVER A:", result_a)
    print("SERVER B:", result_b)

    results = [result_a, result_b]

    statuses = sorted(
        result["status"]
        for result in results
    )

    assert statuses == [200, 409], (
        f"Unexpected statuses: {statuses}"
    )

    report("Concurrent writes serialized correctly")

    # TEST 4: Stale snapshot rejected

    rejected = next(
        result for result in results
        if result["status"] == 409
    )

    assert (
        rejected["detail"]["code"]
        == "snapshot_conflict"
    )

    report("Stale snapshot rejected with HTTP 409")

    # TEST 5: Latest snapshot consistency

    accepted = next(
        result for result in results
        if result["status"] == 200
    )

    with SessionLocal() as db:

        latest = get_latest_snapshot(
            db, ROOM_ID
        )

        assert latest.id == accepted["id"]

        assert (
            latest.code_content
            == accepted["code"]
        )

        latest_id = latest.id

    report("Latest snapshot remains consistent")

    # TEST 6: Duplicate snapshot prevention

    with SessionLocal() as db:

        duplicate = save_snapshot(
            db,
            ROOM_ID,
            make_payload(
                accepted["code"],
                latest_id,
            ),
        )

        assert duplicate.id == latest_id

    report("Identical snapshot deduplication")

    # TEST 7: Retry with current version

    merged_code = (
        "a = 10\n"
        "# Developer A\n"
        "# Developer B"
    )

    with SessionLocal() as db:

        merged = save_snapshot(
            db,
            ROOM_ID,
            make_payload(
                merged_code,
                latest_id,
            ),
        )

        assert merged.id > latest_id

        assert merged.code_content == merged_code

    report("Updated snapshot accepted after conflict")

    # TEST 8: Final stored document

    with SessionLocal() as db:

        latest = get_latest_snapshot(
            db, ROOM_ID
        )

        assert "# Developer A" in latest.code_content
        assert "# Developer B" in latest.code_content

        print("\nFINAL DOCUMENT:")
        print(latest.code_content)

    report("Final stored document consistency")


if __name__ == "__main__":

    try:

        run_tests()

    finally:

        cleanup()

    print("\n" + "=" * 50)
    print(f"ALL {passed} CONCURRENT SNAPSHOT TESTS PASSED")
    print("=" * 50)