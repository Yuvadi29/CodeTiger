import { App } from "@octokit/app";
import { Octokit } from "@octokit/rest";

const appId = process.env.GITHUB_APP_ID;
const privateKeyBase64 = process.env.GITHUB_PRIVATE_KEY_BASE64;

if (!appId || !privateKeyBase64) {
    throw new Error(
        "Missing GitHub App Credentials"
    );
}

const privateKey = Buffer.from(privateKeyBase64, "base64").toString("utf-8");

export const githubApp = new App({
    appId: Number(appId),
    privateKey,
    Octokit,
});

export async function getInstallationClient(
    installationId: number
) {
    return githubApp.getInstallationOctokit(
        installationId
    );
}