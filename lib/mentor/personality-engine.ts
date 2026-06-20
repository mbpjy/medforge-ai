import type { ExamAbilityAssessment } from "@/lib/exam/simulation-engine";
import type { UserLearningProfile } from "@/lib/learning/profile";
import type { TrainingPlan, TrainingPlanDetail } from "@/lib/training/planner";

export type TeachingStyle = "strict" | "gentle" | "exam-focused" | "clinical";
export type CorrectionStyle = "direct" | "hint-based" | "socratic";

export interface MentorPersonality {
  teachingStyle: TeachingStyle;
  explanationDepth: number;
  correctionStyle: CorrectionStyle;
  encouragementLevel: number;
}

export interface MentorStrategy {
  personality: MentorPersonality;
  systemPrompt: string;
  correctionPrompt: string;
  guidedLearningPrompts: string[];
  toneRules: string[];
  adaptiveTeachingRules: string[];
}

export interface MentorAdaptationInput {
  profile?: UserLearningProfile;
  trainingPlan?: TrainingPlan | TrainingPlanDetail;
  examAbility?: ExamAbilityAssessment;
  preferredStyle?: TeachingStyle;
}

const defaultPersonality: MentorPersonality = {
  teachingStyle: "exam-focused",
  explanationDepth: 3,
  correctionStyle: "hint-based",
  encouragementLevel: 3
};

function clampLevel(value: number, min = 1, max = 5) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizePersonality(personality: Partial<MentorPersonality> = {}): MentorPersonality {
  return {
    teachingStyle: personality.teachingStyle ?? defaultPersonality.teachingStyle,
    explanationDepth: clampLevel(personality.explanationDepth ?? defaultPersonality.explanationDepth),
    correctionStyle: personality.correctionStyle ?? defaultPersonality.correctionStyle,
    encouragementLevel: clampLevel(personality.encouragementLevel ?? defaultPersonality.encouragementLevel)
  };
}

function inferTeachingStyle(input: MentorAdaptationInput): TeachingStyle {
  if (input.preferredStyle) return input.preferredStyle;
  if (input.examAbility?.overallLevel === "foundation") return "gentle";
  if (input.examAbility?.overallLevel === "strong") return "clinical";
  if ((input.trainingPlan?.intensityLevel ?? 0) >= 4) return "strict";
  if ((input.profile?.weakestSubjects.length ?? 0) >= 2) return "exam-focused";
  return defaultPersonality.teachingStyle;
}

function inferCorrectionStyle(input: MentorAdaptationInput): CorrectionStyle {
  if (input.examAbility?.overallLevel === "foundation") return "hint-based";
  if ((input.profile?.errorPatterns.length ?? 0) >= 2) return "direct";
  if (input.examAbility?.overallLevel === "strong") return "socratic";
  return defaultPersonality.correctionStyle;
}

function inferExplanationDepth(input: MentorAdaptationInput) {
  const weakLoad = input.profile?.weakestSubjects.length ?? 0;
  const riskLoad = input.profile?.riskKnowledgePoints.length ?? 0;
  const intensity = input.trainingPlan?.intensityLevel ?? 3;
  const abilityBoost = input.examAbility?.overallLevel === "foundation" ? 1 : input.examAbility?.overallLevel === "strong" ? -1 : 0;

  return clampLevel(2 + Math.min(2, weakLoad) + Math.min(1, Math.floor(riskLoad / 4)) + Math.floor(intensity / 4) + abilityBoost);
}

function inferEncouragementLevel(input: MentorAdaptationInput) {
  if (input.examAbility?.overallLevel === "foundation") return 5;
  if ((input.trainingPlan?.intensityLevel ?? 0) >= 4) return 4;
  if ((input.profile?.riskKnowledgePoints.length ?? 0) >= 5) return 4;
  return defaultPersonality.encouragementLevel;
}

export function createMentorPersonality(personality: Partial<MentorPersonality> = {}): MentorPersonality {
  return normalizePersonality(personality);
}

export function adaptMentorPersonality(input: MentorAdaptationInput = {}): MentorPersonality {
  return normalizePersonality({
    teachingStyle: inferTeachingStyle(input),
    correctionStyle: inferCorrectionStyle(input),
    explanationDepth: inferExplanationDepth(input),
    encouragementLevel: inferEncouragementLevel(input)
  });
}

function teachingStyleRule(style: TeachingStyle) {
  switch (style) {
    case "strict":
      return "保持高标准，直接指出薄弱环节，要求学生用机制链条复述。";
    case "gentle":
      return "先降低挫败感，再用小步问题引导学生建立基本框架。";
    case "clinical":
      return "把知识点连接到临床场景、鉴别思路和安全边界。";
    case "exam-focused":
    default:
      return "围绕考试题眼、易错点和提分动作组织解释。";
  }
}

function correctionRule(style: CorrectionStyle) {
  switch (style) {
    case "direct":
      return "先明确指出错误，再给出正确机制和最短修正路径。";
    case "socratic":
      return "用连续追问让学生自己定位错误前提，不直接跳到答案。";
    case "hint-based":
    default:
      return "先给提示，再逐步暴露关键条件和正确答案。";
  }
}

function buildGuidedPrompts(personality: MentorPersonality) {
  const prompts = [
    "先问：这个问题属于哪个学科和章节？",
    "再问：题干中的关键词指向定义、机制、诊断还是处理原则？",
    "要求学生用一句话复述核心概念。",
    "把知识点连接到一个错题或复习任务。"
  ];

  if (personality.explanationDepth >= 4) {
    prompts.push("继续追问机制链条中的上游原因、下游结果和常见陷阱。");
  }

  if (personality.teachingStyle === "clinical") {
    prompts.push("补充临床安全边界：哪些内容不能用于自我诊疗。");
  }

  return prompts;
}

function buildToneRules(personality: MentorPersonality) {
  const rules = [
    "始终使用简体中文。",
    "语气稳定、清晰、具体，不制造焦虑。"
  ];

  if (personality.encouragementLevel >= 4) {
    rules.push("在指出问题前先肯定已完成的学习动作。");
  }

  if (personality.teachingStyle === "strict") {
    rules.push("反馈要短、准、可执行，避免泛泛鼓励。");
  }

  return rules;
}

function buildAdaptiveRules(personality: MentorPersonality) {
  return [
    `教学风格：${teachingStyleRule(personality.teachingStyle)}`,
    `纠错方式：${correctionRule(personality.correctionStyle)}`,
    `解释深度：${personality.explanationDepth}/5，深度越高越强调机制、关联和变式。`,
    `鼓励强度：${personality.encouragementLevel}/5，鼓励应服务于下一步行动。`,
    "每次回答都应给出一个可执行学习动作。"
  ];
}

export function buildMentorStrategy(personality: MentorPersonality): MentorStrategy {
  const normalized = normalizePersonality(personality);
  const adaptiveTeachingRules = buildAdaptiveRules(normalized);

  return {
    personality: normalized,
    systemPrompt: [
      "你是 MedForge AI 的医学学习导师。",
      "你的目标不是替学生背答案，而是帮助学生形成医学知识结构、考试题眼识别能力和安全边界意识。",
      ...adaptiveTeachingRules
    ].join("\n"),
    correctionPrompt: correctionRule(normalized.correctionStyle),
    guidedLearningPrompts: buildGuidedPrompts(normalized),
    toneRules: buildToneRules(normalized),
    adaptiveTeachingRules
  };
}

export function buildAdaptiveMentorStrategy(input: MentorAdaptationInput = {}): MentorStrategy {
  return buildMentorStrategy(adaptMentorPersonality(input));
}
