import time
import uuid

from app.redis.redis_client import (
    get_redis_client,
    check_redis_health,
)


client = get_redis_client()

prefix = f"codesync:test:{uuid.uuid4().hex}"

key = f"{prefix}:connection"
expiry_key = f"{prefix}:expiry"
counter_key = f"{prefix}:counter"


try:

    health = check_redis_health()

    assert health["success"], health

    print("PASS: Redis connection")
    print(health)

    # Test 2: Store data
    assert client.set(key, "online", ex=60)

    print("PASS: Store data")

    # Test 3: Retrieve data
    assert client.get(key) == "online"

    print("PASS: Retrieve data")

    # Test 4: Delete data
    assert client.delete(key) == 1
    assert client.get(key) is None

    print("PASS: Delete data")

    # Test 5: Automatic expiration
    client.set(expiry_key, "temporary", ex=2)

    assert client.get(expiry_key) == "temporary"

    time.sleep(3)

    assert client.get(expiry_key) is None

    print("PASS: Key expiration")

    # Test 6: Atomic counter
    client.set(counter_key, 0, ex=60)

    assert client.incr(counter_key) == 1
    assert client.incr(counter_key) == 2
    assert client.decr(counter_key) == 1

    print("PASS: Atomic counter")

    print("\nALL 6 REDIS BACKEND TESTS PASSED")

finally:

    client.delete(
        key,
        expiry_key,
        counter_key,
    )