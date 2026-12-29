import {Queue} from "bullmq";
import IORedis from "ioredis";

export const REVIEW_QUEUE_NAME = "pull-request-reviews";

const redis = new IORedis(
    process.env.REDIS_URL!,
    {
        maxRetriesPerRequest: null,
    }
);

export const reviewQueue = new Queue(
    REVIEW_QUEUE_NAME,
    {
        connection: redis,
        defaultJobOptions: {
            attempts: 3,

            backoff: {
                type: "exponential",
                delay: 5000
            },

            removeOnComplete: 1000,
            removeOnFail: 500,
        }
    }
);

