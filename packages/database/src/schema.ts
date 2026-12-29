
import {
    pgTable,
    pgEnum,
    uuid,
    varchar,
    text,
    integer,
    timestamp,
    boolean,
    uniqueIndex,
    index,
    jsonb,
} from "drizzle-orm/pg-core";

// -----------------------------
// ENUMS
// -----------------------------

export const reviewJobStatusEnum = pgEnum(
    "review_job_status",
    [
        "queued",
        "processing",
        "completed",
        "failed",
    ]
);

export const reviewStatusEnum = pgEnum(
    "review_status",
    [
        "ingested",
        "processing",
        "completed",
        "failed",
    ]
);

export const findingSeverityEnum = pgEnum(
    "finding_severity",
    [
        "critical",
        "high",
        "medium",
        "low",
    ]
);

export const findingCategoryEnum = pgEnum(
    "finding_category",
    [
        "bug",
        "security",
        "performance",
        "quality",
    ]
);

// -----------------------------
// INSTALLATIONS
// -----------------------------

export const installations = pgTable(
    "installations",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        githubInstallationId: integer(
            "github_installation_id"
        ).notNull().unique(),

        accountLogin: varchar(
            "account_login",
            { length: 255 }
        ).notNull(),

        accountType: varchar(
            "account_type",
            { length: 50 }
        ),

        suspended: boolean("suspended")
            .default(false)
            .notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    }
);

// -----------------------------
// REPOSITORIES
// -----------------------------

export const repositories = pgTable(
    "repositories",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        githubRepositoryId: integer(
            "github_repository_id"
        ).notNull().unique(),

        installationId: uuid(
            "installation_id"
        )
            .notNull()
            .references(() => installations.id),

        owner: varchar("owner", {
            length: 255,
        }).notNull(),

        name: varchar("name", {
            length: 255,
        }).notNull(),

        fullName: varchar("full_name", {
            length: 512,
        }).notNull(),

        defaultBranch: varchar("default_branch", {
            length: 255,
        }),

        isPrivate: boolean("is_private")
            .default(false)
            .notNull(),

        isActive: boolean("is_active")
            .default(true)
            .notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    },
    (table) => [
        index("repositories_installation_idx").on(
            table.installationId
        ),
    ]
);

// -----------------------------
// PULL REQUESTS
// -----------------------------

export const pullRequests = pgTable(
    "pull_requests",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        repositoryId: uuid(
            "repository_id"
        )
            .notNull()
            .references(() => repositories.id),

        githubPrNumber: integer(
            "github_pr_number"
        ).notNull(),

        title: text("title").notNull(),

        description: text("description"),

        state: varchar("state", {
            length: 50,
        }).notNull(),

        htmlUrl: text("html_url").notNull(),

        baseBranch: varchar("base_branch", {
            length: 255,
        }),

        headBranch: varchar("head_branch", {
            length: 255,
        }),

        baseSha: varchar("base_sha", {
            length: 40,
        }),

        headSha: varchar("head_sha", {
            length: 40,
        }),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("pull_requests_repo_number_idx").on(
            table.repositoryId,
            table.githubPrNumber
        ),
    ]
);

// -----------------------------
// REVIEW JOBS
// -----------------------------

export const reviewJobs = pgTable(
    "review_jobs",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        deliveryId: varchar("delivery_id", {
            length: 255,
        }).notNull().unique(),

        pullRequestId: uuid(
            "pull_request_id"
        )
            .notNull()
            .references(() => pullRequests.id),

        headSha: varchar("head_sha", {
            length: 40,
        }).notNull(),

        status: reviewJobStatusEnum("status")
            .default("queued")
            .notNull(),

        attempts: integer("attempts")
            .default(0)
            .notNull(),

        errorMessage: text("error_message"),

        startedAt: timestamp("started_at", {
            withTimezone: true,
        }),

        completedAt: timestamp("completed_at", {
            withTimezone: true,
        }),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    },
    (table) => [
        index("review_jobs_pr_idx").on(
            table.pullRequestId
        ),

        index("review_jobs_status_idx").on(
            table.status
        ),
    ]
);

// -----------------------------
// REVIEWS
// -----------------------------

export const reviews = pgTable(
    "reviews",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        pullRequestId: uuid(
            "pull_request_id"
        )
            .notNull()
            .references(() => pullRequests.id),

        headSha: varchar("head_sha", {
            length: 40,
        }).notNull(),

        status: reviewStatusEnum("status")
            .default("ingested")
            .notNull(),

        summary: text("summary"),

        totalFindings: integer("total_findings")
            .default(0)
            .notNull(),

        startedAt: timestamp("started_at", {
            withTimezone: true,
        }),

        completedAt: timestamp("completed_at", {
            withTimezone: true,
        }),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("reviews_pr_sha_idx").on(
            table.pullRequestId,
            table.headSha
        ),
    ]
);

// -----------------------------
// REVIEW FINDINGS
// -----------------------------

export const reviewFindings = pgTable(
    "review_findings",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        reviewId: uuid("review_id")
            .notNull()
            .references(() => reviews.id),

        filePath: text("file_path").notNull(),

        startLine: integer("start_line"),

        endLine: integer("end_line"),

        category: findingCategoryEnum(
            "category"
        ).notNull(),

        severity: findingSeverityEnum(
            "severity"
        ).notNull(),

        title: varchar("title", {
            length: 500,
        }).notNull(),

        description: text("description")
            .notNull(),

        suggestion: text("suggestion"),

        confidence: integer("confidence"),

        metadata: jsonb("metadata"),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow().notNull(),
    },
    (table) => [
        index("review_findings_review_idx").on(
            table.reviewId
        ),
    ]
);
