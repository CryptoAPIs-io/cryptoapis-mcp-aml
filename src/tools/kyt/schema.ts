import * as z from "zod";
import { RequestMetadataSchema } from "@cryptoapis-io/mcp-shared";
import { KYT_CHECK_BLOCKCHAINS, KYT_SOURCE_OF_FUNDS_BLOCKCHAINS } from "../../api/kyt-blockchains.js";

export const KytAction = z.enum([
    "list-risk-categories",
    "check-transfer",
    "get-transfer",
    "list-transfers",
    "delete-customer-data",
    "get-customer",
    "list-customers",
    "get-source-of-funds",
    "get-source-of-funds-result",
    "list-rules",
    "create-rule",
    "update-rule",
    "delete-rule",
    "check-withdrawal-attempt",
    "get-withdrawal-attempt",
    "list-withdrawal-attempts",
    "list-alerts",
    "get-alert",
    "update-alert",
    "create-webhook",
    "get-webhook",
    "update-webhook",
    "delete-webhook",
]);

export const KytToolSchema = z
    .object({
        action: KytAction.describe("Action to perform"),
        blockchain: z
            .enum(KYT_CHECK_BLOCKCHAINS)
            .optional()
            .describe(
                `Blockchain - required for check-transfer, check-withdrawal-attempt and get-source-of-funds; optional filter for list-transfers. check-transfer, check-withdrawal-attempt and list-transfers accept: ${KYT_CHECK_BLOCKCHAINS.join(", ")}. get-source-of-funds accepts only: ${KYT_SOURCE_OF_FUNDS_BLOCKCHAINS.join(", ")}`
            ),
        referenceId: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Id of a previously checked transfer, withdrawal attempt, source-of-funds trace, rule or alert - required for get-transfer, get-source-of-funds-result, update-rule, delete-rule, get-withdrawal-attempt, get-alert and update-alert"
            ),
        customerId: z
            .string()
            .min(1)
            .max(128)
            .regex(/^[A-Za-z0-9._:-]+$/)
            .optional()
            .describe(
                "Your own reference for a customer (1-128 chars, letters/digits/._:- only, no email or name) - required for delete-customer-data and get-customer; optional filter for list-customers, list-transfers, list-withdrawal-attempts and list-alerts; optional on check-transfer and check-withdrawal-attempt"
            ),
        transactionHash: z
            .string()
            .min(1)
            .optional()
            .describe("Hash of the transaction containing the transfer - required for check-transfer"),
        recipient: z
            .string()
            .min(1)
            .optional()
            .describe(
                "The address that received (or is about to receive) the transfer - required for check-transfer and check-withdrawal-attempt"
            ),
        direction: z
            .enum(["incoming", "outgoing", "both"])
            .optional()
            .describe(
                "Transfer direction - required for check-transfer (incoming or outgoing only) and create-rule (incoming, outgoing or both); optional filter for list-transfers (incoming or outgoing only); optional on update-rule (incoming, outgoing or both)"
            ),
        contract: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Token contract address; leave out for the chain's native coin - optional on check-transfer and check-withdrawal-attempt"
            ),
        amount: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Amount in the coin's or token's own unit (not base units) - required for check-withdrawal-attempt; optional on check-transfer, to pick one of several transfers to the same recipient"
            ),
        withdrawalId: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Your own id of the withdrawal, unique per account - required for check-withdrawal-attempt; optional on check-transfer, to link an outgoing transfer to the withdrawal check with the same id"
            ),
        counterpartyAddress: z
            .string()
            .min(1)
            .optional()
            .describe("Only return transfers whose counterparty is this address - optional filter for list-transfers"),
        alertReferenceId: z
            .string()
            .min(1)
            .optional()
            .describe("Only return transfers linked to this alert - optional filter for list-transfers"),
        fromTimestamp: z
            .number()
            .int()
            .optional()
            .describe(
                "Unix seconds, bounds included - optional filter for list-transfers, list-withdrawal-attempts and list-alerts"
            ),
        toTimestamp: z
            .number()
            .int()
            .optional()
            .describe(
                "Unix seconds, bounds included - optional filter for list-transfers, list-withdrawal-attempts and list-alerts"
            ),
        address: z
            .string()
            .min(1)
            .optional()
            .describe("The address to trace the source and destination of funds for - required for get-source-of-funds"),
        category: z
            .string()
            .min(1)
            .optional()
            .describe(
                "A risk category from list-risk-categories - required for create-rule; optional on update-rule"
            ),
        exposureType: z
            .enum(["direct", "indirect"])
            .optional()
            .describe(
                "direct: the counterparty itself has this category; indirect: this share of the counterparty's incoming money comes from this category - required for create-rule; optional on update-rule"
            ),
        amountThreshold: z
            .string()
            .min(1)
            .optional()
            .describe(
                "USD; the rule hits from this transfer value up (absent means any amount) - optional on create-rule and update-rule"
            ),
        exposureThreshold: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Indirect rules only: the rule hits from this share up, 0 to 1 - optional on create-rule and update-rule"
            ),
        riskBand: z
            .enum(["low", "medium", "high", "severe"])
            .optional()
            .describe(
                "Risk level - required for create-rule; optional on update-rule; optional filter for list-customers and list-alerts"
            ),
        isActive: z
            .boolean()
            .optional()
            .describe(
                "Whether the rule or webhook is active (false switches it off) - optional on create-rule, update-rule, create-webhook and update-webhook"
            ),
        status: z
            .enum(["open", "in_review", "dismissed", "flagged"])
            .optional()
            .describe("Alert status - required for update-alert; optional filter for list-alerts"),
        alertType: z
            .enum(["check", "address"])
            .optional()
            .describe("Only return alerts of this type - optional filter for list-alerts"),
        comment: z
            .string()
            .max(500)
            .optional()
            .describe("Up to 500 characters, kept in the alert's status history - optional on update-alert"),
        callbackUrl: z
            .string()
            .min(1)
            .optional()
            .describe(
                "The URL that receives KYT alerts; must be verified in your Dashboard - required for create-webhook; optional on update-webhook (at least one of callbackUrl, callbackSecretKey or isActive is required there)"
            ),
        callbackSecretKey: z
            .string()
            .min(1)
            .optional()
            .describe(
                "Secret key that signs the webhook payload - optional on create-webhook and update-webhook (at least one of callbackUrl, callbackSecretKey or isActive is required there)"
            ),
        limit: z
            .number()
            .int()
            .min(1)
            .max(50)
            .optional()
            .describe(
                "Number of items to return per page (1-50, defaults to 10) - applies to list-risk-categories, list-transfers, list-customers, list-rules, list-withdrawal-attempts and list-alerts"
            ),
        startingAfter: z
            .string()
            .optional()
            .describe(
                "Pagination cursor - pass the previous response's last record id to fetch the next page; applies to list-risk-categories, list-transfers, list-customers, list-rules, list-withdrawal-attempts and list-alerts"
            ),
    })
    .merge(RequestMetadataSchema);

export type KytToolInput = z.infer<typeof KytToolSchema>;
