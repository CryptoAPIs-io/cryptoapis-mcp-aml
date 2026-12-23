import { AML_SCREENABLE_BLOCKCHAINS } from "../api/transactions/screen-transaction/types.js";
import { AML_EXPOSURE_BLOCKCHAINS } from "../api/exposure/types.js";
import { KYT_CHECK_BLOCKCHAINS, KYT_SOURCE_OF_FUNDS_BLOCKCHAINS } from "../api/kyt-blockchains.js";

/**
 * Static resource describing the AML capabilities available in this package.
 *
 * verify-address has no blockchain parameter (address format alone identifies the chain);
 * screen-transaction requires an explicit blockchain from AML_SCREENABLE_BLOCKCHAINS;
 * get-address-exposure and list-address-exposure-paths require a blockchain from the
 * narrower AML_EXPOSURE_BLOCKCHAINS (no exposure graph for arbitrum, avalanche, base,
 * optimism, tezos or kaspa).
 */

export type AmlCapability = {
    tool: string;
    description: string;
    actions: {
        name: string;
        description: string;
        requiredParams: readonly string[];
        optionalParams?: readonly string[];
    }[];
};

export type SupportedCapabilitiesResource = {
    description: string;
    screenableBlockchains: readonly string[];
    exposureBlockchains: readonly string[];
    kytCheckBlockchains: readonly string[];
    kytSourceOfFundsBlockchains: readonly string[];
    capabilities: readonly AmlCapability[];
};

/**
 * Format AML capabilities as human-readable text for embedding in prompt output.
 */
export function formatAmlCapabilities(data: SupportedCapabilitiesResource): string {
    const lines: string[] = ["Supported AML capabilities:"];
    for (const cap of data.capabilities) {
        lines.push(`\n${cap.tool}: ${cap.description}`);
        for (const action of cap.actions) {
            const params =
                action.requiredParams.length > 0 ? ` (requires: ${action.requiredParams.join(", ")})` : "";
            lines.push(`  • ${action.name}: ${action.description}${params}`);
        }
    }
    lines.push(`\nscreen-transaction supported blockchains: ${data.screenableBlockchains.join(", ")}`);
    lines.push(
        `\nget-address-exposure/list-address-exposure-paths supported blockchains: ${data.exposureBlockchains.join(", ")}`
    );
    lines.push(
        `\ncheck-transfer/check-withdrawal-attempt supported blockchains: ${data.kytCheckBlockchains.join(", ")}`
    );
    lines.push(`\nget-source-of-funds supported blockchains: ${data.kytSourceOfFundsBlockchains.join(", ")}`);
    return lines.join("\n");
}

export const supportedCapabilities: SupportedCapabilitiesResource = {
    description:
        "AML risk-screening tools for blockchain addresses and transactions. verify-address works across any supported chain from the address format alone; screen-transaction, get-address-exposure and list-address-exposure-paths require the blockchain to be specified explicitly.",
    screenableBlockchains: AML_SCREENABLE_BLOCKCHAINS,
    exposureBlockchains: AML_EXPOSURE_BLOCKCHAINS,
    kytCheckBlockchains: KYT_CHECK_BLOCKCHAINS,
    kytSourceOfFundsBlockchains: KYT_SOURCE_OF_FUNDS_BLOCKCHAINS,
    capabilities: [
        {
            tool: "aml",
            description: "Check AML risk for an address or a transaction",
            actions: [
                {
                    name: "verify-address",
                    description: "Check if an address is flagged or associated with fraud, sanctions, or other AML risk categories (1 check per call)",
                    requiredParams: ["address"],
                },
                {
                    name: "screen-transaction",
                    description: "Screen a transaction and its participants against AML data (2 checks per call)",
                    requiredParams: ["blockchain", "transactionHash"],
                },
                {
                    name: "get-address-exposure",
                    description: "Get an address's exposure to risky entities/categories in the AML exposure graph (1 check per request)",
                    requiredParams: ["blockchain", "address"],
                },
                {
                    name: "list-address-exposure-paths",
                    description: "List the paths connecting an address to risky entities in the AML exposure graph (0.5 checks per page)",
                    requiredParams: ["blockchain", "address"],
                    optionalParams: ["rootAddress", "limit", "startingAfter"],
                },
            ],
        },
        {
            tool: "kyt",
            description:
                "Monitor transfers and withdrawal attempts for AML risk, trace source of funds, and manage the rules, alerts, webhook and customer data behind those checks",
            actions: [
                {
                    name: "list-risk-categories",
                    description: "List the risk categories a check can be flagged for (free)",
                    requiredParams: [],
                    optionalParams: ["limit", "startingAfter"],
                },
                {
                    name: "check-transfer",
                    description: "Check a transfer for AML risk (2 checks per call)",
                    requiredParams: ["blockchain", "transactionHash", "recipient", "direction"],
                    optionalParams: ["contract", "amount", "customerId", "withdrawalId"],
                },
                {
                    name: "get-transfer",
                    description: "Read back a previously checked transfer (free)",
                    requiredParams: ["referenceId"],
                },
                {
                    name: "list-transfers",
                    description: "List checked transfers (free)",
                    requiredParams: [],
                    optionalParams: [
                        "customerId",
                        "direction",
                        "blockchain",
                        "counterpartyAddress",
                        "alertReferenceId",
                        "fromTimestamp",
                        "toTimestamp",
                        "limit",
                        "startingAfter",
                    ],
                },
                {
                    name: "delete-customer-data",
                    description: "Permanently delete a customer's stored KYT data (free, irreversible)",
                    requiredParams: ["customerId"],
                },
                {
                    name: "get-customer",
                    description: "Get a customer's aggregated KYT risk profile (free)",
                    requiredParams: ["customerId"],
                },
                {
                    name: "list-customers",
                    description: "List customers (free)",
                    requiredParams: [],
                    optionalParams: ["riskBand", "limit", "startingAfter"],
                },
                {
                    name: "get-source-of-funds",
                    description: "Start a source-of-funds trace for an address (5 checks per call)",
                    requiredParams: ["blockchain", "address"],
                },
                {
                    name: "get-source-of-funds-result",
                    description: "Poll a source-of-funds trace by its referenceId (free)",
                    requiredParams: ["referenceId"],
                },
                {
                    name: "list-rules",
                    description: "List the rules that raise alerts on a matching check (free)",
                    requiredParams: [],
                    optionalParams: ["limit", "startingAfter"],
                },
                {
                    name: "create-rule",
                    description: "Create a rule that raises an alert on a matching check (free)",
                    requiredParams: ["category", "exposureType", "direction", "riskBand"],
                    optionalParams: ["amountThreshold", "exposureThreshold", "isActive"],
                },
                {
                    name: "update-rule",
                    description: "Update an existing rule, including switching it off (free)",
                    requiredParams: ["referenceId"],
                    optionalParams: [
                        "category",
                        "exposureType",
                        "direction",
                        "amountThreshold",
                        "exposureThreshold",
                        "riskBand",
                        "isActive",
                    ],
                },
                {
                    name: "delete-rule",
                    description: "Permanently delete a rule (free, irreversible)",
                    requiredParams: ["referenceId"],
                },
                {
                    name: "check-withdrawal-attempt",
                    description: "Check a withdrawal you are about to send for AML risk (2 checks per call)",
                    requiredParams: ["blockchain", "recipient", "amount", "withdrawalId"],
                    optionalParams: ["contract", "customerId"],
                },
                {
                    name: "get-withdrawal-attempt",
                    description: "Read back a previously checked withdrawal attempt (free)",
                    requiredParams: ["referenceId"],
                },
                {
                    name: "list-withdrawal-attempts",
                    description: "List checked withdrawal attempts (free)",
                    requiredParams: [],
                    optionalParams: ["customerId", "fromTimestamp", "toTimestamp", "limit", "startingAfter"],
                },
                {
                    name: "list-alerts",
                    description: "List alerts raised by rule matches (free)",
                    requiredParams: [],
                    optionalParams: [
                        "status",
                        "riskBand",
                        "customerId",
                        "alertType",
                        "fromTimestamp",
                        "toTimestamp",
                        "limit",
                        "startingAfter",
                    ],
                },
                {
                    name: "get-alert",
                    description: "Get a single alert (free)",
                    requiredParams: ["referenceId"],
                },
                {
                    name: "update-alert",
                    description: "Change an alert's status and optionally add a comment (free)",
                    requiredParams: ["referenceId", "status"],
                    optionalParams: ["comment"],
                },
                {
                    name: "create-webhook",
                    description: "Register the URL that receives KYT alerts (free)",
                    requiredParams: ["callbackUrl"],
                    optionalParams: ["callbackSecretKey", "isActive"],
                },
                {
                    name: "get-webhook",
                    description: "Get the registered KYT webhook (free)",
                    requiredParams: [],
                },
                {
                    name: "update-webhook",
                    description:
                        "Update the registered webhook's URL, secret or active state - at least one of callbackUrl, callbackSecretKey or isActive is required (free)",
                    requiredParams: [],
                    optionalParams: ["callbackUrl", "callbackSecretKey", "isActive"],
                },
                {
                    name: "delete-webhook",
                    description: "Permanently delete the registered webhook (free, irreversible)",
                    requiredParams: [],
                },
            ],
        },
    ],
};
