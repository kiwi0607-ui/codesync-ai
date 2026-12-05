import os


class RedisConfig:

    HOST = os.getenv("REDIS_HOST", "127.0.0.1")

    PORT = int(os.getenv("REDIS_PORT", "6379"))

    DB = 0

    PASSWORD = os.getenv("REDIS_PASSWORD") or None

    SOCKET_TIMEOUT = 5

    CONNECT_TIMEOUT = 5

    MAX_CONNECTIONS = 20

    KEY_PREFIX = "codesync:"