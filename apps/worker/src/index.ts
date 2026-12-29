import "dotenv/config";

import { Worker } from "bullmq";
import IORedis from "ioredis";
import { ingestPullRequest } from "./github/pull-request-ingestion";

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

        const data = job.data;

        console.log("Repository:", data.repositoryFullName);
        console.log("PR Number:", data.pullRequestNumber);
        console.log("Head SHA:", data.headSha);

        // Fetch PR metadata, diff and source context
        const context = await ingestPullRequest({
            installationId: data.installationId,

            repositoryId: data.repositoryId,
            owner: data.owner,
            repositoryName: data.repositoryName,

            pullRequestNumber: data.pullRequestNumber,
            headSha: data.headSha,
        })

        // 2. Print ingestion summary.
        // Never print complete source code or secrets.
        console.log("\nINGESTION COMPLETED");

        console.log({
            repository: context.repository.fullName,
            pullRequest: context.pullRequest.number,

            title: context.pullRequest.title,

            totalChangedFiles:
                context.ingestion.totalChangedFiles,

            fetchedFiles:
                context.ingestion.fetchedFiles,

            skippedFiles:
                context.ingestion.skippedFiles,

            truncated:
                context.ingestion.truncated,
        });

        for (const file of context.files) {
            console.log({
                filename: file.filename,
                status: file.status,
                additions: file.additions,
                deletions: file.deletions,
                hasPatch: Boolean(file.patch),
                hasContent: Boolean(file.content),
            });
        }

        // Return metadata only.
        // Do not store complete source code in Redis job results.
        return {
            success: true,
            repository: context.repository.fullName,
            pullRequest: context.pullRequest.number,
            headSha: context.pullRequest.headSha,
            totalFiles: context.ingestion.totalChangedFiles,
            fetchedFiles: context.ingestion.fetchedFiles,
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