import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type UpdateAlertInput = RequestMetadata & {
    referenceId: string;
    status: "open" | "in_review" | "dismissed" | "flagged";
    comment?: string;
};

export function updateAlert(client: CryptoApisHttpClient, input: UpdateAlertInput) {
    return client.request<unknown>("PATCH", `/kyt/alerts/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        body: { data: { item: { status: input.status, comment: input.comment } } },
        host: "aml",
    });
}
