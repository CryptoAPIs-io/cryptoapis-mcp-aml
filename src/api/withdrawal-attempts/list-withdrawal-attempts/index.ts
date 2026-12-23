import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type ListWithdrawalAttemptsInput = RequestMetadata & {
    customerId?: string;
    fromTimestamp?: number;
    toTimestamp?: number;
    limit?: number;
    startingAfter?: string;
};

export function listWithdrawalAttempts(client: CryptoApisHttpClient, input: ListWithdrawalAttemptsInput) {
    return client.request<unknown>("GET", "/kyt/withdrawal-attempts", {
        query: {
            context: input.context,
            customerId: input.customerId,
            fromTimestamp: input.fromTimestamp,
            toTimestamp: input.toTimestamp,
            limit: input.limit,
            startingAfter: input.startingAfter,
        },
        host: "aml",
    });
}
