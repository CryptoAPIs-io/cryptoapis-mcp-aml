import { AML_CHECK_UNITS } from "../dist/tools/aml/index.js";

/** Renders "1 check" / "<n> checks" for the action's entry in amlTool.checks. */
export function renderChecks(amlTool, action) {
    const n = amlTool.checks[action];
    return `${n} ${n === 1 ? "check" : "checks"}`;
}

/** Renders "1 check per call" / "0.5 checks per page" etc., using AML_CHECK_UNITS (default "call"). */
export function renderChecksPerUnit(amlTool, action) {
    const unit = AML_CHECK_UNITS[action] || "call";
    return `${renderChecks(amlTool, action)} per ${unit}`;
}

/** Escapes regex metacharacters so a rendered value (e.g. "0.5") can be used literally in a RegExp. */
export function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
