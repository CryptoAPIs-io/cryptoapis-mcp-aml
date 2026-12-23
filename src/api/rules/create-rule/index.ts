import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type CreateRuleInput = RequestMetadata & {
    category: string;
    exposureType: "direct" | "indirect";
    direction: "incoming" | "outgoing" | "both";
    riskBand: "low" | "medium" | "high" | "severe";
    amountThreshold?: string;
    exposureThreshold?: string;
    isActive?: boolean;
};

export function createRule(client: CryptoApisHttpClient, input: CreateRuleInput) {
    return client.request<unknown>("POST", "/kyt/rules", {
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
