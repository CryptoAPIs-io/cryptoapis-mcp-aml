import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type ListRulesInput = RequestMetadata & {
    limit?: number;
    startingAfter?: string;
};

export function listRules(client: CryptoApisHttpClient, input: ListRulesInput) {
    return client.request<unknown>("GET", "/kyt/rules", {
        query: { context: input.context, limit: input.limit, startingAfter: input.startingAfter },
        host: "aml",
    });
}
