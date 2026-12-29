
export interface PullRequestFile {
    filename: string;
    previousFilename?: string;

    status: string;

    additions: number;
    deletions: number;
    changes: number;

    patch?: string;
    content?: string;

    contentSkippedReason?: string;
}

export interface PullRequestContext {
    repository: {
        id: number;
        owner: string;
        name: string;
        fullName: string;
    };

    pullRequest: {
        number: number;
        title: string;
        description: string;

        state: string;
        htmlUrl: string;

        baseRef: string;
        headRef: string;

        baseSha: string;
        headSha: string;
    };

    files: PullRequestFile[];

    ingestion: {
        totalChangedFiles: number;
        fetchedFiles: number;
        skippedFiles: number;
        truncated: boolean;
    };
}
