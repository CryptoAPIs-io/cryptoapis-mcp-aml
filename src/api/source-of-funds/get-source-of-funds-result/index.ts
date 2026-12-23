import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetSourceOfFundsResultInput = RequestMetadata & {
    referenceId: string;
};

export function getSourceOfFundsResult(client: CryptoApisHttpClient, input: GetSourceOfFundsResultInput) {
    return client.request<unknown>("GET", `/kyt/source-of-funds/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
