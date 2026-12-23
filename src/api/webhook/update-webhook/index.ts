import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type UpdateWebhookInput = RequestMetadata & {
    callbackUrl?: string;
    callbackSecretKey?: string;
    isActive?: boolean;
};

export function updateWebhook(client: CryptoApisHttpClient, input: UpdateWebhookInput) {
    return client.request<unknown>("PATCH", "/kyt/webhook", {
        query: { context: input.context },
        body: {
            data: {
                item: {
                    callbackUrl: input.callbackUrl,
                    callbackSecretKey: input.callbackSecretKey,
                    isActive: input.isActive,
                },
            },
        },
        host: "aml",
    });
}
