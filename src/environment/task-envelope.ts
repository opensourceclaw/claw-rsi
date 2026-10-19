/**
 * claw-rsi S4-M3 — TaskEnvelope factory (regime/reveal pass-through).
 *
 * A task source that has regime/reveal data passes it through; a source without
 * it yields null (never fabricated). The permission guard runs at this ingress
 * so no task can carry authority into the environment.
 */

import {
  assertTaskCarriesNoPermissions,
  type RegimeLabel,
  type RevealStamp,
  type TaskEnvelope,
} from "./types.js";

export interface TaskEnvelopeInput<TInput = unknown> {
  readonly taskId: string;
  readonly input: TInput;
  readonly regime?: RegimeLabel | null;
  readonly reveal?: RevealStamp | null;
  readonly difficulty?: number;
  readonly origin: { readonly source: string; readonly ref: string };
}

export function makeTaskEnvelope<TInput = unknown>(
  input: TaskEnvelopeInput<TInput>,
): TaskEnvelope<TInput> {
  const task: TaskEnvelope<TInput> = {
    taskId: input.taskId,
    input: input.input,
    regime: input.regime ?? null,
    reveal: input.reveal ?? null,
    ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
    origin: input.origin,
  };
  assertTaskCarriesNoPermissions(task);
  return task;
}
