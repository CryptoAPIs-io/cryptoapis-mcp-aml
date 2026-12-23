import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetWithdrawalAttemptInput = RequestMetadata & {
    referenceId: string;
};

export function getWithdrawalAttempt(client: CryptoApisHttpClient, input: GetWithdrawalAttemptInput) {
    return client.request<unknown>("GET", `/kyt/withdrawal-attempts/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
