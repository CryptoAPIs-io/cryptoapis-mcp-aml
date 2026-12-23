import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetCustomerInput = RequestMetadata & {
    customerId: string;
};

export function getCustomer(client: CryptoApisHttpClient, input: GetCustomerInput) {
    return client.request<unknown>("GET", `/kyt/customers/${encodeURIComponent(input.customerId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
