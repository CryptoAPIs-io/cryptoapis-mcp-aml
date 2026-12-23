import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type GetTransferInput = RequestMetadata & {
    referenceId: string;
};

export function getTransfer(client: CryptoApisHttpClient, input: GetTransferInput) {
    return client.request<unknown>("GET", `/kyt/transfers/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
