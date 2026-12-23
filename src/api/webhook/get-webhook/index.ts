import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetWebhookInput = RequestMetadata;

export function getWebhook(client: CryptoApisHttpClient, input: GetWebhookInput) {
    return client.request<unknown>("GET", "/kyt/webhook", {
        query: { context: input.context },
        host: "aml",
    });
}
