import json
import time
import uuid

from app.redis.redis_client import get_redis_client
from app.redis.redis_config import RedisConfig


class RedisPubSub:

    def __init__(self):
        self.client = get_redis_client()

    @staticmethod
    def channel_name(channel: str) -> str:
        return f"{RedisConfig.KEY_PREFIX}{channel}"

    def publish(
        self,
        channel: str,
        event_type: str,
        payload: dict,
    ) -> dict:

        event = {
            "event_id": str(uuid.uuid4()),
            "event_type": event_type,
            "timestamp": time.time(),
            "payload": payload,
        }

        subscribers = self.client.publish(
            self.channel_name(channel),
            json.dumps(event),
        )

        return {
            "success": True,
            "event_id": event["event_id"],
            "subscribers": subscribers,
        }

    def subscribe(self, channel: str):

        subscriber = self.client.pubsub()

        subscriber.subscribe(
            self.channel_name(channel)
        )

        return subscriber

    @staticmethod
    def decode_message(message: dict):

        if message.get("type") != "message":
            return None

        return json.loads(message["data"])