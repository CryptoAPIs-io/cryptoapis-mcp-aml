import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type DeleteCustomerDataInput = RequestMetadata & {
    customerId: string;
};

export function deleteCustomerData(client: CryptoApisHttpClient, input: DeleteCustomerDataInput) {
    return client.request<unknown>("DELETE", `/kyt/customers/${encodeURIComponent(input.customerId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
