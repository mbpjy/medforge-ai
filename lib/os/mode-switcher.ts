export type MedicalOSMode = "learning" | "exam" | "training" | "clinical" | "emergency";

export interface ModeSwitchResult {
  mode: MedicalOSMode;
  confidence: number;
  reasons: string[];
}

const modeSignals: Record<MedicalOSMode, string[]> = {
  emergency: [
    "急诊",
    "胸痛",
    "心梗",
    "卒中",
    "中风",
    "呼吸衰竭",
    "呼吸困难",
    "意识丧失",
    "抽搐",
    "大出血",
    "休克",
    "severe chest pain",
    "stroke",
    "myocardial infarction",
    "respiratory failure"
  ],
  clinical: ["问诊", "病例", "病人", "患者", "主诉", "查体", "诊断", "治疗", "检查", "clinical", "patient", "diagnosis", "treatment"],
  exam: ["考试", "题", "真题", "模拟考", "选择题", "考点", "刷题", "exam", "question", "mock exam"],
  training: ["训练", "错题", "薄弱", "强化", "复盘", "提分", "training", "mistake", "weak point"],
  learning: ["解释", "学习", "机制", "知识点", "复习", "总结", "learning", "explain", "review", "mechanism"]
};

function includesSignal(text: string, signal: string) {
  return text.includes(signal.toLowerCase());
}

function scoreMode(text: string, mode: MedicalOSMode) {
  const signals = modeSignals[mode];
  const hits = signals.filter((signal) => includesSignal(text, signal));
  const priorityBoost = mode === "emergency" && hits.length ? 3 : mode === "clinical" && hits.length ? 1 : 0;

  return {
    mode,
    hits,
    score: hits.length + priorityBoost
  };
}

export function switchMedicalMode(input: string): ModeSwitchResult {
  const normalized = input.toLowerCase();
  const scored = (Object.keys(modeSignals) as MedicalOSMode[])
    .map((mode) => scoreMode(normalized, mode))
    .sort((a, b) => b.score - a.score);
  const best = scored[0];

  if (!best || best.score <= 0) {
    return {
      mode: "learning",
      confidence: 0.45,
      reasons: ["未检测到强模式信号，默认进入医学学习模式。"]
    };
  }

  const total = scored.reduce((sum, item) => sum + item.score, 0);
  return {
    mode: best.mode,
    confidence: Number((best.score / Math.max(1, total)).toFixed(2)),
    reasons: best.hits.map((hit) => `命中 ${best.mode} 信号：${hit}`)
  };
}

export function modeBehaviorPrompt(mode: MedicalOSMode) {
  switch (mode) {
    case "exam":
      return "考试模式：突出考点、题眼、易错选项、解题路径和考场记忆钩子。";
    case "training":
      return "训练模式：突出错因归类、薄弱点强化、重复训练动作和提分路径。";
    case "clinical":
      return "医生问诊模式：按主诉、现病史、体征、检查、鉴别诊断、处理原则组织，但不得替代真实诊疗。";
    case "emergency":
      return "急诊处理模式：优先识别危险信号，给出立即就医/急救行动框架，避免远程诊断和用药指令。";
    case "learning":
    default:
      return "教学模式：按概念定义、机制链条、例子、易错点和复习动作讲解。";
  }
}
