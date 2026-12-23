import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type UpdateRuleInput = RequestMetadata & {
    referenceId: string;
    category?: string;
    exposureType?: "direct" | "indirect";
    direction?: "incoming" | "outgoing" | "both";
    amountThreshold?: string;
    exposureThreshold?: string;
    riskBand?: "low" | "medium" | "high" | "severe";
    isActive?: boolean;
};

export function updateRule(client: CryptoApisHttpClient, input: UpdateRuleInput) {
    return client.request<unknown>("PATCH", `/kyt/rules/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        body: {
            data: {
                item: {
                    category: input.category,
                    exposureType: input.exposureType,
                    direction: input.direction,
                    amountThreshold: input.amountThreshold,
                    exposureThreshold: input.exposureThreshold,
                    riskBand: input.riskBand,
                    isActive: input.isActive,
                },
            },
        },
        host: "aml",
    });
}
