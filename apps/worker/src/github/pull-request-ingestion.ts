
import type { PullRequestContext } from "./types";

import { getInstallationClient } from "./app";

export interface IngestPullRequestInput {
    installationId: number;

    repositoryId: number;
    owner: string;
    repositoryName: string;

    pullRequestNumber: number;
    headSha: string;
}

const MAX_FILES = 50;
const MAX_FILE_SIZE = 100 * 1024;
const FILE_FETCH_CONCURRENCY = 5;

export async function ingestPullRequest(
    input: IngestPullRequestInput
): Promise<PullRequestContext> {
    const {
        installationId,
        owner,
        repositoryName,
        pullRequestNumber,
        headSha,
    } = input;

    const octokit = await getInstallationClient(
        installationId
    );

    // 1. Fetch PR metadata
    const { data: pr } = await octokit.rest.pulls.get({
        owner,
        repo: repositoryName,
        pull_number: pullRequestNumber,
    });

    // 2. Verify the webhook still represents
    // the current PR head.
    if (pr.head.sha !== headSha) {
        throw new Error(
            "Pull Request head changed before ingestion. " +
            "A newer webhook may already be queued."
        );
    }

    // 3. Fetch all changed files
    const allFiles = await octokit.paginate(
        octokit.rest.pulls.listFiles,
        {
            owner,
            repo: repositoryName,
            pull_number: pullRequestNumber,
            per_page: 100,
        }
    );

    // Limit processing for the first MVP.
    const selectedFiles = allFiles.slice(
        0,
        MAX_FILES
    );

    console.log(
        `Found ${allFiles.length} changed files`
    );

    // 4. Fetch file contents in small batches
    const files = [];

    for (
        let i = 0;
        i < selectedFiles.length;
        i += FILE_FETCH_CONCURRENCY
    ) {
        const batch = selectedFiles.slice(
            i,
            i + FILE_FETCH_CONCURRENCY
        );

        const results = await Promise.all(
            batch.map(async (file) => {
                let content: string | undefined;
                let contentSkippedReason: string | undefined;

                // Deleted files don't exist at the new head.
                if (file.status === "removed") {
                    contentSkippedReason = "File removed";
                } else if (!file.patch) {
                    contentSkippedReason = "Patch unavailable";
                } else {
                    try {
                        const response =
                            await octokit.rest.repos.getContent({
                                owner,
                                repo: repositoryName,
                                path: file.filename,
                                ref: headSha,
                            });

                        const data = response.data;

                        if (
                            !Array.isArray(data) &&
                            data.type === "file"
                        ) {
                            if (data.size > MAX_FILE_SIZE) {
                                contentSkippedReason =
                                    "File exceeds 100 KB limit";
                            } else if (
                                data.encoding === "base64"
                            ) {
                                content = Buffer.from(
                                    data.content.replace(/\n/g, ""),
                                    "base64"
                                ).toString("utf-8");
                            } else {
                                contentSkippedReason =
                                    "Unsupported file encoding";
                            }
                        } else {
                            contentSkippedReason =
                                "Not a regular file";
                        }
                    } catch (error) {
                        contentSkippedReason =
                            error instanceof Error
                                ? error.message
                                : "Content fetch failed";

                        console.warn(
                            `Could not fetch ${file.filename}:`,
                            contentSkippedReason
                        );
                    }
                }

                return {
                    filename: file.filename,

                    previousFilename:
                        file.previous_filename,

                    status: file.status,

                    additions: file.additions,
                    deletions: file.deletions,
                    changes: file.changes,

                    patch: file.patch,
                    content,
                    contentSkippedReason,
                };
            })
        );

        files.push(...results);
    }

    // 5. Return normalized context
    const context: PullRequestContext = {
        repository: {
            id: input.repositoryId,
            owner,
            name: repositoryName,
            fullName: `${owner}/${repositoryName}`,
        },

        pullRequest: {
            number: pr.number,
            title: pr.title,
            description: pr.body ?? "",

            state: pr.state,
            htmlUrl: pr.html_url,

            baseRef: pr.base.ref,
            headRef: pr.head.ref,

            baseSha: pr.base.sha,
            headSha: pr.head.sha,
        },

        files,

        ingestion: {
            totalChangedFiles: allFiles.length,
            fetchedFiles: files.filter(
                (file) => file.content !== undefined
            ).length,
            skippedFiles: files.filter(
                (file) => file.content === undefined
            ).length,
            truncated: allFiles.length > MAX_FILES,
        },
    };

    return context;
}
