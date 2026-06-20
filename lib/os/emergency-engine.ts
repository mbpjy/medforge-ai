export type EmergencyLevel = "none" | "low" | "medium" | "high" | "critical";

export interface EmergencyAssessment {
  level: EmergencyLevel;
  detectedRisks: string[];
  actionPlan: string[];
  requiresImmediateCare: boolean;
}

const emergencyRules: Array<{ risk: string; level: EmergencyLevel; signals: string[]; actions: string[] }> = [
  {
    risk: "疑似心梗/急性冠脉综合征",
    level: "critical",
    signals: ["心梗", "胸痛", "胸闷", "大汗", "放射痛", "myocardial infarction", "severe chest pain"],
    actions: ["立即呼叫急救或前往急诊。", "避免自行开车就医。", "等待急救时保持安静并记录发作时间。"]
  },
  {
    risk: "疑似脑卒中",
    level: "critical",
    signals: ["脑卒中", "中风", "偏瘫", "口角歪斜", "言语不清", "stroke", "facial droop"],
    actions: ["立即启动卒中急救流程。", "记录最后正常时间。", "不要自行进食饮水或服药。"]
  },
  {
    risk: "呼吸衰竭/严重呼吸困难",
    level: "critical",
    signals: ["呼吸衰竭", "严重呼吸困难", "紫绀", "不能平卧", "respiratory failure", "severe dyspnea"],
    actions: ["立即寻求急救。", "保持气道通畅和半坐位。", "若有氧疗设备需由专业人员指导使用。"]
  },
  {
    risk: "休克或循环不稳定",
    level: "high",
    signals: ["休克", "血压测不到", "意识丧失", "晕厥", "大出血", "shock", "syncope"],
    actions: ["立即急诊评估。", "平卧并避免进食饮水。", "持续观察意识、呼吸和出血情况。"]
  },
  {
    risk: "高危症状组合",
    level: "medium",
    signals: ["高热", "抽搐", "剧烈头痛", "持续呕吐", "严重腹痛"],
    actions: ["尽快线下就医。", "记录体温、持续时间、伴随症状和既往病史。"]
  }
];

const levelWeight: Record<EmergencyLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

function includesSignal(text: string, signal: string) {
  return text.includes(signal.toLowerCase());
}

function highestLevel(levels: EmergencyLevel[]) {
  return levels.sort((a, b) => levelWeight[b] - levelWeight[a])[0] ?? "none";
}

export function assessEmergency(input: string): EmergencyAssessment {
  const normalized = input.toLowerCase();
  const matched = emergencyRules.filter((rule) => rule.signals.some((signal) => includesSignal(normalized, signal)));
  const level = highestLevel(matched.map((rule) => rule.level));
  const actionPlan = Array.from(new Set(matched.flatMap((rule) => rule.actions)));

  return {
    level,
    detectedRisks: matched.map((rule) => rule.risk),
    actionPlan:
      actionPlan.length > 0
        ? actionPlan
        : ["未检测到明确急症信号。", "如出现胸痛、呼吸困难、意识障碍、偏瘫、大出血等情况，应立即线下急诊。"],
    requiresImmediateCare: level === "high" || level === "critical"
  };
}
