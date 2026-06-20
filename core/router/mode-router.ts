import { modeBehaviorPrompt, switchMedicalMode, type MedicalOSMode, type ModeSwitchResult } from "@/lib/os/mode-switcher";
import type { StructuredMedicalContext } from "@/core/intelligence/medical-intelligence-engine";
import type { UnifiedMedicalInput } from "@/core/input/unified-input";
import type { MedicalReasoningGraph } from "@/core/reasoning/medical-reasoning-core";

export interface ModeRoute {
  mode: MedicalOSMode;
  confidence: number;
  reasons: string[];
  behaviorPrompt: string;
}

export function routeMedicalMode(input: UnifiedMedicalInput, context?: StructuredMedicalContext, reasoning?: MedicalReasoningGraph): ModeRoute {
  const base: ModeSwitchResult = switchMedicalMode(input.content);
  let mode = base.mode;
  const reasons = [...base.reasons];

  if (reasoning?.activeCausalChains.some((chain) => chain.labels.includes("Hypertension")) && input.kind === "question") {
    mode = "exam";
    reasons.push("题目输入包含可考机制链，路由到 exam。");
  }

  const semanticDomain = context?.semanticContext.domain;
  if (semanticDomain && semanticDomain !== "general" && base.mode === "learning") {
    reasons.push(`医学领域上下文：${semanticDomain}`);
  }

  return {
    mode,
    confidence: base.confidence,
    reasons,
    behaviorPrompt: modeBehaviorPrompt(mode)
  };
}
