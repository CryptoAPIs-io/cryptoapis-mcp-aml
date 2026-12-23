import type { ToolChecks } from "@cryptoapis-io/mcp-shared";

/**
 * Checks per call (AML host, X-Checks-Consumed) for every kyt action. Every action not listed
 * here explicitly is free: the three checks below are the only KYT routes with a nonzero cost.
 */
export const KYT_CHECKS: ToolChecks = {
    "list-risk-categories": 0,
    "check-transfer": 2,
    "get-transfer": 0,
    "list-transfers": 0,
    "delete-customer-data": 0,
    "get-customer": 0,
    "list-customers": 0,
    "get-source-of-funds": 5,
    "get-source-of-funds-result": 0,
    "list-rules": 0,
    "create-rule": 0,
    "update-rule": 0,
    "delete-rule": 0,
    "check-withdrawal-attempt": 2,
    "get-withdrawal-attempt": 0,
    "list-withdrawal-attempts": 0,
    "list-alerts": 0,
    "get-alert": 0,
    "update-alert": 0,
    "create-webhook": 0,
    "get-webhook": 0,
    "update-webhook": 0,
    "delete-webhook": 0,
};
