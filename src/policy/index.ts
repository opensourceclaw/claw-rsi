/**
 * claw-rsi v6.0.0-rc.1 — Meta-policy lifecycle barrel.
 *
 * INTERNAL SURFACE (review G-3): intentionally NOT exported via the package
 * `exports` map (which stays "." / "./pi"). Opening an export creates a
 * long-term compatibility contract; these symbols serve internal governance
 * and anti-misuse purposes only.
 */

export type {
  PolicyChoiceSet,
  PolicyDerivation,
  PolicyStatus,
  SampleAdequacy,
  PolicyVersionRecord,
  PolicyAuditEntry,
  PolicyGateVerdict,
  PolicyReportInput,
  PolicyReport,
} from "./policy-types.js";
export { validatePolicyChoices, canonicalPolicyString, choiceStringsByPoint, policyIdOf, initialPolicy } from "./policy-registry.js";
export type { PolicyValidation } from "./policy-registry.js";
export { POLICY_STORE_RELPATH, loadPolicies, upsertPolicy, restorePolicy } from "./policy-store.js";
export type { PolicyGateInput } from "./policy-gate.js";
export { evaluatePolicyChange, reportHashOf, POLICY_REPORT_HASH_FIELDS } from "./policy-gate.js";
export { renderPolicyReport } from "./policy-report.js";
