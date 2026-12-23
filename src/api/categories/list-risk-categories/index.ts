import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type ListRiskCategoriesInput = RequestMetadata & {
    limit?: number;
    startingAfter?: string;
};

export function listRiskCategories(client: CryptoApisHttpClient, input: ListRiskCategoriesInput) {
    return client.request<unknown>("GET", "/kyt/categories", {
        query: { context: input.context, limit: input.limit, startingAfter: input.startingAfter },
        host: "aml",
    });
}
