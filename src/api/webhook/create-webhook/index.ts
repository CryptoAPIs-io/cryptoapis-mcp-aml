import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type CreateWebhookInput = RequestMetadata & {
    callbackUrl: string;
    callbackSecretKey?: string;
    isActive?: boolean;
};

export function createWebhook(client: CryptoApisHttpClient, input: CreateWebhookInput) {
    return client.request<unknown>("POST", "/kyt/webhook", {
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
