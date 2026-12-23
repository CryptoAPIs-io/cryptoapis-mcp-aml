import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type ListAlertsInput = RequestMetadata & {
    status?: "open" | "in_review" | "dismissed" | "flagged";
    riskBand?: "low" | "medium" | "high" | "severe";
    customerId?: string;
    alertType?: "check" | "address";
    fromTimestamp?: number;
    toTimestamp?: number;
    limit?: number;
    startingAfter?: string;
};

export function listAlerts(client: CryptoApisHttpClient, input: ListAlertsInput) {
    return client.request<unknown>("GET", "/kyt/alerts", {
        query: {
            context: input.context,
            status: input.status,
            riskBand: input.riskBand,
            customerId: input.customerId,
            alertType: input.alertType,
            fromTimestamp: input.fromTimestamp,
            toTimestamp: input.toTimestamp,
            limit: input.limit,
            startingAfter: input.startingAfter,
        },
        host: "aml",
    });
}
