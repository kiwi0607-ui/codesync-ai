import { createClient } from "redis";

const client = createClient({
    url: "redis://127.0.0.1:6379",
    socket: {
        connectTimeout: 5000,
        reconnectStrategy: false,
    },
});

client.on("error", (error) => {
    console.error("Redis error:", error.message);
});

async function testRedis() {
    try {
        await client.connect();

        console.log("PASS: Node.js Redis connection");

        const response = await client.ping();

        if (response !== "PONG") {
            throw new Error("Unexpected PING response");
        }

        console.log("PASS: Redis PING");
        console.log("Response:", response);

        console.log("\nALL NODE.JS REDIS TESTS PASSED");

    } catch (error) {
        console.error("FAIL:", error.message);
        process.exitCode = 1;

    } finally {
        if (client.isOpen) {
            await client.quit();
        }
    }
}

testRedis();