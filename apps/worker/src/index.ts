import "dotenv/config";

import { Worker } from "bullmq";
import IORedis from "ioredis";

const QUEUE_NAME = "pull-request-reviews";

const redis = new IORedis(
    process.env.REDIS_URL!,
    {
        maxRetriesPerRequest: null,
    }
);

const worker = new Worker(
    QUEUE_NAME,

    async (job) => {
        console.log("--------------------------------");
        console.log("Processing Pull Request Review");
        console.log("--------------------------------");

        console.log("Job ID:", job.id);
        console.log("Repository:", job.data.repositoryFullName);
        console.log("PR Number:", job.data.pullRequestNumber);
        console.log("Head SHA:", job.data.headSha);
        console.log("Installation:", job.data.installationId);

        // Next milestone:
        // Fetch PR diff and start AI review.

        return {
            success: true,
            message: "Review job received successfully",
        };
    },

    {
        connection: redis,
        concurrency: 3,
    }
);

worker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
    console.error(`Job ${job?.id} failed:`, error);
});

worker.on("error", (error) => {
    console.error("Worker error:", error);
});

console.log("🚀 CodeReview AI Worker is running");
console.log(`Listening to queue: ${QUEUE_NAME}`);

async function shutdown() {
    console.log("Shutting down worker...");

    await worker.close();
    await redis.quit();

    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);