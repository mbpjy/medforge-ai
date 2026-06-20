import type { EmergencyAssessment } from "@/lib/os/emergency-engine";
import type { MedicalOSMode } from "@/lib/os/mode-switcher";
import type { VirtualPatient } from "@/lib/os/patient-simulation";

export interface HospitalWorkflowStep {
  stage: "挂号" | "问诊" | "检查" | "诊断" | "治疗" | "随访";
  objective: string;
  actions: string[];
}

export interface HospitalWorkflow {
  mode: MedicalOSMode;
  steps: HospitalWorkflowStep[];
}

export function buildHospitalWorkflow(input: {
  mode: MedicalOSMode;
  patient: VirtualPatient;
  emergency: EmergencyAssessment;
}): HospitalWorkflow {
  const urgent = input.emergency.requiresImmediateCare;

  return {
    mode: input.mode,
    steps: [
      {
        stage: "挂号",
        objective: urgent ? "急诊分诊并识别生命危险。" : "明确就诊科室与学习/问诊目标。",
        actions: urgent ? ["优先急诊分诊", "评估意识、呼吸、循环"] : ["记录主诉", "确认既往史和当前问题"]
      },
      {
        stage: "问诊",
        objective: `围绕 ${input.patient.chiefComplaint} 补全病史。`,
        actions: ["询问起病时间", "询问诱因和缓解因素", "询问伴随症状、用药史和过敏史"]
      },
      {
        stage: "检查",
        objective: "选择能验证推理链的检查线索。",
        actions: urgent ? ["生命体征", "心电图/血氧/床旁评估", "必要时急诊实验室检查"] : ["体格检查", "基础生命体征", "与受累系统相关的实验室或影像线索"]
      },
      {
        stage: "诊断",
        objective: "形成鉴别诊断与最可能问题。",
        actions: ["整合主诉、体征和检查", `优先考虑：${input.patient.possibleDisease}`, "列出需排除的高危疾病"]
      },
      {
        stage: "治疗",
        objective: urgent ? "建立急救优先级和转诊路径。" : "形成学习层面的处理原则。",
        actions: urgent ? input.emergency.actionPlan : ["解释治疗原则", "标注不可自行用药或替代医生诊疗", "回到教材/指南核对"]
      },
      {
        stage: "随访",
        objective: "追踪结局和复习闭环。",
        actions: ["记录症状变化", "复盘推理链", "生成需要复习的知识点和错题训练方向"]
      }
    ]
  };
}
