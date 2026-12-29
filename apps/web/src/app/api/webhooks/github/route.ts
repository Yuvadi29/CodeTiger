import { NextRequest, NextResponse } from "next/server";

import { verifyGitHubSignature } from "@/lib/github/verify-signature";
import { reviewQueue } from "@/lib/queue/review-queue";

// export const runtime = "nodejs";

interface PullRequestPayload {
    action: string;

    number: number;

    installation?: {
        id: number;
    };

    repository: {
        id: number;
        name: string;
        full_name: string;
        owner: {
            login: string;
        };
    };

    pull_request: {
        title: string;
        html_url: string;

        head: {
            sha: string;
            ref: string;
        };

        base: {
            ref: string;
        };
    };
}

const SUPPORTED_ACTIONS = [
    "opened",
    "synchronize",
    "reopened",
    "ready_for_review",
];

export async function POST(req: NextRequest) {
    try {
        // 1. Read raw request body
        const rawBody = await req.text();

        // 2. Verify GitHub signature
        const signature = req.headers.get(
            "x-hub-signature-256"
        );

        const isValid = verifyGitHubSignature(
            rawBody,
            signature
        );

        if (!isValid) {
            return NextResponse.json(
                { error: "Invalid webhook signature" },
                { status: 401 }
            );
        }

        // 3. Read GitHub headers
        const event = req.headers.get("x-github-event");

        const deliveryId = req.headers.get(
            "x-github-delivery"
        );

        if (!deliveryId) {
            return NextResponse.json(
                { error: "Missing delivery ID" },
                { status: 400 }
            );
        }

        // 4. Ignore unrelated events
        if (event !== "pull_request") {
            return NextResponse.json({
                received: true,
                ignored: true,
            });
        }

        // 5. Parse payload
        let payload: PullRequestPayload;

        try {
            payload = JSON.parse(rawBody);
        } catch {
            return NextResponse.json(
                { error: "Invalid JSON payload" },
                { status: 400 }
            );
        }

        // 6. Filter supported actions
        if (!SUPPORTED_ACTIONS.includes(payload.action)) {
            return NextResponse.json({
                received: true,
                ignored: true,
                action: payload.action,
            });
        }

        // 7. Validate required fields
        if (
            !payload.number ||
            !payload.repository?.id ||
            !payload.repository?.owner?.login ||
            !payload.installation?.id ||
            !payload.pull_request?.head?.sha
        ) {
            return NextResponse.json(
                { error: "Invalid pull request payload" },
                { status: 400 }
            );
        }

        // 8. Enqueue review job
        const job = await reviewQueue.add(
            "review-pull-request",
            {
                deliveryId,
                action: payload.action,

                installationId: payload.installation.id,

                repositoryId: payload.repository.id,
                repositoryName: payload.repository.name,
                repositoryFullName: payload.repository.full_name,
                owner: payload.repository.owner.login,

                pullRequestNumber: payload.number,
                pullRequestTitle: payload.pull_request.title,
                pullRequestUrl: payload.pull_request.html_url,

                headSha: payload.pull_request.head.sha,
                headRef: payload.pull_request.head.ref,
                baseRef: payload.pull_request.base.ref,
            },
            {
                jobId: deliveryId,
            }
        );

        // 9. Respond immediately
        return NextResponse.json(
            {
                received: true,
                queued: true,
                jobId: job.id,
            },
            { status: 202 }
        );
    } catch (error) {
        console.error("GitHub webhook error:", error);

        return NextResponse.json(
            { error: "Internal webhook processing error" },
            { status: 500 }
        );
    }
}