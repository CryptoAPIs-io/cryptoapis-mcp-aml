import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetAlertInput = RequestMetadata & {
    referenceId: string;
};

export function getAlert(client: CryptoApisHttpClient, input: GetAlertInput) {
    return client.request<unknown>("GET", `/kyt/alerts/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
