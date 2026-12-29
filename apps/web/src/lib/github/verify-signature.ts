import {
    createHmac,
    timingSafeEqual,
} from "node:crypto";

export function verifyGitHubSignature(
    payload: string,
    signature: string | null
): boolean {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;

    if (!secret || !signature) {
        return false;
    }

    const expected =
        "sha256=" +
        createHmac("sha256", secret)
            .update(payload)
            .digest("hex");

    const expectedBuffer = Buffer.from(expected);
    const signatureBuffer = Buffer.from(signature);

    if (expectedBuffer.length !== signatureBuffer.length) {
        return false;
    }

    return timingSafeEqual(
        expectedBuffer,
        signatureBuffer
    );
}