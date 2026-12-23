import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type DeleteWebhookInput = RequestMetadata;

export function deleteWebhook(client: CryptoApisHttpClient, input: DeleteWebhookInput) {
    return client.request<unknown>("DELETE", "/kyt/webhook", {
        query: { context: input.context },
        host: "aml",
    });
}
