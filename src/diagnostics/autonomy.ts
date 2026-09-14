/**
 * claw-rsi v5.8.0 T4 — autonomyLevel governance annotation (design §6, APPROVED
 * 2026-09-14).
 *
 * 与章程「治理型 L2」定位一致（README › Governance Positioning）：当前等级恒
 * L1-L2；L3-L5 出界是治理选择而非能力差距——越级须声明目标等级并携带 Peter
 * 审批引用（charter 修订）。本版只建字段与校验（裁决 #5），不强制填充。
 */

export const AUTONOMY_LEVELS = ["L1", "L2", "L3", "L4", "L5"] as const;

/** 当前等级（governed ceiling）。 */
export type AutonomyLevel = "L1" | "L2";
/** 越级提案声明的目标等级（boundary-crossing targets）。 */
export type ProposedLevel = "L3" | "L4" | "L5";

export interface AutonomyAnnotation {
  /** 当前等级——恒 L1-L2（治理型 L2 定位）。 */
  level: AutonomyLevel;
  /** 越级提案声明的目标等级。 */
  targetLevel?: ProposedLevel;
  /** Peter 审批引用（charter 修订）；越级出现即必填。 */
  approvalRef?: string;
}

export type AutonomyCheck =
  | { ok: true; annotation?: AutonomyAnnotation }
  | { ok: false; reason: string };

/**
 * fail-closed 四规则（设计 §6.1）：
 * 1. undefined → 收（旧数据零迁移；报表面缺省显示「L1-L2 governed」区间，不虚构具体级）。
 * 2. level ∈ {L1, L2} → 收；否则拒（当前等级不得越界）。
 * 3. targetLevel 出现 + approvalRef 缺失/空白 → 拒（越级 = charter 修订，须 Peter 审批）。
 * 4. targetLevel + 非空 approvalRef → 收并记录（审计：被治理的路线图，非默认滑移）。
 * 纯函数，零 IO；合法返回携带原注解（approvalRef 即审计记录）。
 */
export function assertAutonomyLevel(a: AutonomyAnnotation | undefined): AutonomyCheck {
  if (a === undefined) return { ok: true };
  if (a.level !== "L1" && a.level !== "L2") {
    return {
      ok: false,
      reason: `autonomy level out of governed range: ${String(a.level)} — ceiling is L2, boundary crossing requires charter revision`,
    };
  }
  if (a.targetLevel !== undefined) {
    if (a.targetLevel !== "L3" && a.targetLevel !== "L4" && a.targetLevel !== "L5") {
      return {
        ok: false,
        reason: `invalid targetLevel: ${String(a.targetLevel)} — proposed levels are L3/L4/L5`,
      };
    }
    if (typeof a.approvalRef !== "string" || a.approvalRef.trim().length === 0) {
      return {
        ok: false,
        reason: "boundary-crossing targetLevel requires a Peter approval reference (charter revision)",
      };
    }
  }
  return { ok: true, annotation: a };
}
