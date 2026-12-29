import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
    path: fileURLToPath(
        new URL(
            "../../apps/web/.env.local",
            import.meta.url
        )
    ),
});

export default defineConfig({
    schema: "./src/schema.ts",
    out: "./drizzle",
    dialect: "postgresql",

    dbCredentials: {
        url: process.env.DATABASE_URL!,
    },
});