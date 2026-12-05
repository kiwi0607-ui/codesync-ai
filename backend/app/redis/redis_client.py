import redis

from app.redis.redis_config import RedisConfig


redis_pool = redis.ConnectionPool(
    host=RedisConfig.HOST,
    port=RedisConfig.PORT,
    db=RedisConfig.DB,
    password=RedisConfig.PASSWORD,
    decode_responses=True,
    socket_timeout=RedisConfig.SOCKET_TIMEOUT,
    socket_connect_timeout=RedisConfig.CONNECT_TIMEOUT,
    max_connections=RedisConfig.MAX_CONNECTIONS,
)


redis_client = redis.Redis(
    connection_pool=redis_pool
)


def get_redis_client():
    return redis_client


def check_redis_health() -> dict:

    try:
        connected = redis_client.ping()

        return {
            "success": bool(connected),
            "status": (
                "healthy" if connected else "unavailable"
            ),
            "service": "Redis",
            "host": RedisConfig.HOST,
            "port": RedisConfig.PORT,
        }

    except redis.exceptions.RedisError:

        return {
            "success": False,
            "status": "unavailable",
            "service": "Redis",
            "message": "Cannot connect to Redis.",
        }