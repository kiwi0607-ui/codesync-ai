import time
import uuid

from app.redis.pubsub import RedisPubSub


publisher = RedisPubSub()
subscriber_service = RedisPubSub()

channel = f"test:pubsub:{uuid.uuid4().hex}"

subscriber = subscriber_service.subscribe(channel)

try:

    deadline = time.monotonic() + 5
    subscribed = False

    while time.monotonic() < deadline:

        message = subscriber.get_message(
            timeout=0.5
        )

        if message and message["type"] == "subscribe":
            subscribed = True
            break

    assert subscribed, "Subscription failed."

    print("PASS: Channel subscription")

    result = publisher.publish(
        channel=channel,
        event_type="code_update",
        payload={
            "room_id": "test-room",
            "username": "developer",
            "code": "print('Hello CodeSync AI')",
        },
    )

    assert result["success"]

    print("PASS: Event publishing")

    assert result["subscribers"] >= 1

    print("PASS: Subscriber detection")

    received = None
    deadline = time.monotonic() + 5

    while time.monotonic() < deadline:

        message = subscriber.get_message(
            timeout=0.5
        )

        if message and message["type"] == "message":

            received = RedisPubSub.decode_message(
                message
            )

            break

    assert received is not None

    print("PASS: Event receiving")

    assert received["event_type"] == "code_update"

    print("PASS: Event type validation")

    assert received["event_id"] == result["event_id"]
    assert received["payload"]["room_id"] == "test-room"
    assert received["payload"]["code"] == (
        "print('Hello CodeSync AI')"
    )

    print("PASS: Payload integrity")

    print("\nALL 6 PUB/SUB TESTS PASSED")

finally:

    subscriber.close()