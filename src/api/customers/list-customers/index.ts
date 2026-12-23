import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type ListCustomersInput = RequestMetadata & {
    riskBand?: "low" | "medium" | "high" | "severe";
    limit?: number;
    startingAfter?: string;
};

export function listCustomers(client: CryptoApisHttpClient, input: ListCustomersInput) {
    return client.request<unknown>("GET", "/kyt/customers", {
        query: {
            context: input.context,
            riskBand: input.riskBand,
            limit: input.limit,
            startingAfter: input.startingAfter,
        },
        host: "aml",
    });
}
