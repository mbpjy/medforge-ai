import type { MedicalReasoningResult } from "@/lib/medical/medical-reasoning-engine";
import type { EmergencyAssessment, EmergencyLevel } from "@/lib/os/emergency-engine";
import type { MedicalOSContext } from "@/lib/os/medical-os-kernel";
import type { MedicalOSMode } from "@/lib/os/mode-switcher";
import type { EvidenceAssessment } from "@/lib/trust/evidence-engine";
import type { TrustAssessment } from "@/lib/trust/confidence-engine";

export interface FinalMedicalDecision {
  mode: MedicalOSMode;
  riskLevel: EmergencyLevel | "learning";
  confidenceScore: number;
  trustLevel: string;
  evidenceSummary: string;
  clinicalReasoningSummary: string;
  actionPriority: string[];
  finalInstruction: string;
}

function actionByMode(mode: MedicalOSMode, emergency: EmergencyAssessment) {
  if (mode === "emergency" || emergency.requiresImmediateCare) return emergency.actionPlan;
  if (mode === "exam") return ["突出题眼和因果链。", "把机制转化为考点和易错项。"];
  if (mode === "training") return ["定位错因。", "安排重复训练和薄弱知识点回炉。"];
  if (mode === "clinical") return ["按医院流程补全问诊。", "输出鉴别诊断和检查思路，不给出替代诊疗结论。"];
  return ["按教学模式解释概念。", "给出复习动作。"];
}

export function buildFinalMedicalDecision(input: {
  osContext: MedicalOSContext;
  reasoning: MedicalReasoningResult;
  evidenceAssessment: EvidenceAssessment;
  trustAssessment: TrustAssessment;
}): FinalMedicalDecision {
  const riskLevel = input.osContext.emergency.requiresImmediateCare ? input.osContext.emergency.level : input.osContext.mode === "emergency" ? input.osContext.emergency.level : "learning";

  return {
    mode: input.osContext.mode,
    riskLevel,
    confidenceScore: input.trustAssessment.confidence.finalScore,
    trustLevel: input.trustAssessment.safety.level,
    evidenceSummary: input.evidenceAssessment.explanation,
    clinicalReasoningSummary: input.reasoning.conclusion,
    actionPriority: actionByMode(input.osContext.mode, input.osContext.emergency),
    finalInstruction:
      input.osContext.mode === "emergency"
        ? "优先输出急症识别、立即行动和安全边界。"
        : "按当前模式输出医学推理、证据依据和下一步学习/训练/问诊动作。"
  };
}
