import type { ExamAbilityAssessment, MistakeAttribution, MockExamScoreReport, ScoreImprovementPlan } from "@/lib/exam/simulation-engine";
import { buildLearningPath, type LearningPath } from "@/lib/learning/path";
import { getUserLearningProfile, type UserLearningProfile } from "@/lib/learning/profile";
import { buildUserProfileBehavior } from "@/lib/user-profile/context";
import type { UserProfileData } from "@/lib/user-profile/types";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import type { KnowledgePoint, ReviewTask, UserQuestionRecord } from "@/types";

export interface TrainingPlan {
  dailyTasks: string[];
  focusTopics: string[];
  intensityLevel: number;
}

export interface TrainingPlannerInput {
  userId: string;
  examScoreReport?: MockExamScoreReport;
  examAbility?: ExamAbilityAssessment;
  mistakes?: MistakeAttribution[];
  improvementPlan?: ScoreImprovementPlan;
  horizonDays?: number;
}

export interface TrainingPlanDetail extends TrainingPlan {
  weeklyStructure: string[];
  reviewKnowledgePointIds: string[];
  practiceMix: {
    reviewTasks: number;
    weakPointQuestions: number;
    simulationQuestions: number;
  };
  rationale: string[];
}

interface TrainingSignals {
  profile: UserLearningProfile;
  userProfile: UserProfileData;
  learningPath: LearningPath;
  knowledgePoints: KnowledgePoint[];
  reviewTasks: ReviewTask[];
  questionRecords: UserQuestionRecord[];
}

function unique(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function clampIntensity(value: number) {
  return Math.max(1, Math.min(5, Math.round(value)));
}

function dueOrOverdueTasks(tasks: ReviewTask[]) {
  return tasks.filter((task) => task.status === "due" || task.status === "overdue");
}

function knowledgeByTitle(points: KnowledgePoint[]) {
  return new Map(points.map((point) => [point.title, point]));
}

function calculateIntensity(input: TrainingPlannerInput, signals: TrainingSignals) {
  const weakSubjectLoad = signals.profile.weakestSubjects.length;
  const riskLoad = signals.profile.riskKnowledgePoints.length;
  const overdueLoad = signals.reviewTasks.filter((task) => task.status === "overdue").length;
  const mistakeLoad = input.mistakes?.filter((mistake) => mistake.severity === "high").length ?? 0;
  const examPenalty =
    input.examScoreReport && input.examScoreReport.accuracy < 0.5
      ? 2
      : input.examScoreReport && input.examScoreReport.accuracy < 0.7
        ? 1
        : 0;
  const abilityPenalty =
    input.examAbility?.overallLevel === "foundation"
      ? 2
      : input.examAbility?.overallLevel === "developing"
        ? 1
        : 0;

  const profileAdjustment = buildUserProfileBehavior(signals.userProfile).trainingIntensityAdjustment;
  return clampIntensity(1 + Math.min(2, weakSubjectLoad) + Math.min(1, Math.floor(riskLoad / 3)) + Math.min(1, overdueLoad) + Math.min(1, mistakeLoad) + examPenalty + abilityPenalty + profileAdjustment);
}

function buildFocusTopics(input: TrainingPlannerInput, signals: TrainingSignals) {
  const titleMap = knowledgeByTitle(signals.knowledgePoints);
  const examKnowledgeTopics = input.improvementPlan?.mustReviewKnowledgePointIds
    .map((id) => signals.knowledgePoints.find((point) => point.id === id)?.title)
    .filter((title): title is string => Boolean(title)) ?? [];
  const mistakeSubjects = input.mistakes?.map((mistake) => mistake.subject) ?? [];
  const riskTopics = signals.profile.riskKnowledgePoints
    .map((title) => titleMap.get(title)?.title ?? title);

  return unique([
    ...examKnowledgeTopics,
    ...riskTopics,
    ...signals.profile.weakestSubjects,
    ...mistakeSubjects,
    ...(input.improvementPlan?.prioritySubjects ?? [])
  ]).slice(0, 10);
}

function buildReviewKnowledgeIds(input: TrainingPlannerInput, signals: TrainingSignals) {
  const titleMap = knowledgeByTitle(signals.knowledgePoints);
  const riskIds = signals.profile.riskKnowledgePoints
    .map((title) => titleMap.get(title)?.id)
    .filter((id): id is string => Boolean(id));
  const dueIds = dueOrOverdueTasks(signals.reviewTasks).map((task) => task.knowledgePointId);
  const mistakeIds = input.mistakes?.flatMap((mistake) => mistake.relatedKnowledgePointIds) ?? [];
  const improvementIds = input.improvementPlan?.mustReviewKnowledgePointIds ?? input.examAbility?.improvementPlan.mustReviewKnowledgePointIds ?? [];

  return unique([...improvementIds, ...mistakeIds, ...dueIds, ...riskIds]).slice(0, 16);
}

function buildDailyTasks(input: TrainingPlannerInput, signals: TrainingSignals, focusTopics: string[], reviewKnowledgePointIds: string[], intensityLevel: number) {
  const baseTasks = [
    ...(signals.userProfile.goal === "clinical" ? ["完成一次病例线索到鉴别诊断的训练"] : []),
    ...(signals.userProfile.goal === "exam" ? ["完成一组目标考试高频考点训练"] : []),
    ...dueOrOverdueTasks(signals.reviewTasks).slice(0, 4).map((task) => `完成复习任务：${task.title}`),
    ...signals.learningPath.todayTasks,
    ...reviewKnowledgePointIds.slice(0, 4).map((id) => {
      const point = signals.knowledgePoints.find((item) => item.id === id);
      return point ? `强化知识点：${point.title}` : `强化知识点：${id}`;
    }),
    ...focusTopics.slice(0, 3).map((topic) => `围绕 ${topic} 做 5 道训练题`),
    ...(input.mistakes ?? []).slice(0, 3).map((mistake) => `错题归因复盘：${mistake.reason}`)
  ];
  const targetCount = intensityLevel <= 2 ? 4 : intensityLevel <= 4 ? 6 : 8;

  return unique(baseTasks).slice(0, targetCount);
}

function buildWeeklyStructure(horizonDays: number, intensityLevel: number, focusTopics: string[]) {
  const days = Math.max(3, Math.min(14, horizonDays));
  const reviewLoad = intensityLevel >= 4 ? "高强度复习 + 题组训练" : intensityLevel >= 3 ? "复习 + 小题组" : "轻量复习";

  return Array.from({ length: Math.min(days, 7) }, (_, index) => {
    const topic = focusTopics[index % Math.max(1, focusTopics.length)] ?? "综合知识点";
    return `第 ${index + 1} 天：${reviewLoad}｜主题：${topic}`;
  });
}

function buildPracticeMix(intensityLevel: number) {
  return {
    reviewTasks: intensityLevel + 1,
    weakPointQuestions: intensityLevel * 3,
    simulationQuestions: intensityLevel >= 4 ? 20 : intensityLevel >= 3 ? 12 : 8
  };
}

function buildRationale(input: TrainingPlannerInput, signals: TrainingSignals, intensityLevel: number) {
  const rationale = [
    signals.profile.weakestSubjects.length ? `薄弱学科：${signals.profile.weakestSubjects.join("、")}` : "",
    signals.profile.errorPatterns.length ? `主要错因：${signals.profile.errorPatterns.join("；")}` : "",
    signals.profile.riskKnowledgePoints.length ? `高风险知识点 ${signals.profile.riskKnowledgePoints.length} 个` : "",
    dueOrOverdueTasks(signals.reviewTasks).length ? `到期/逾期复习任务 ${dueOrOverdueTasks(signals.reviewTasks).length} 个` : "",
    input.examScoreReport ? `最近模拟考试正确率 ${Math.round(input.examScoreReport.accuracy * 100)}%` : "",
    input.examAbility ? `考试能力等级：${input.examAbility.overallLevel}` : "",
    `用户目标：${signals.userProfile.goal}；学习阶段：${signals.userProfile.studyLevel}`,
    `训练强度：${intensityLevel}/5`
  ];

  return rationale.filter(Boolean);
}

async function loadSignals(userId: string): Promise<TrainingSignals> {
  const [profile, knowledgePoints, reviewTasks, questionRecords, userProfile] = await Promise.all([
    getUserLearningProfile(userId),
    knowledgeRepository.listByUser(userId),
    reviewRepository.listByUser(userId),
    questionRepository.listRecordsByUser(userId),
    userProfileRepository.getOrCreateForUser(userId)
  ]);

  return {
    profile,
    userProfile,
    learningPath: buildLearningPath(profile, userProfile),
    knowledgePoints,
    reviewTasks,
    questionRecords
  };
}

export async function buildTrainingPlan(input: TrainingPlannerInput): Promise<TrainingPlanDetail> {
  const signals = await loadSignals(input.userId);
  const intensityLevel = calculateIntensity(input, signals);
  const focusTopics = buildFocusTopics(input, signals);
  const reviewKnowledgePointIds = buildReviewKnowledgeIds(input, signals);
  const dailyTasks = buildDailyTasks(input, signals, focusTopics, reviewKnowledgePointIds, intensityLevel);
  const horizonDays = input.horizonDays ?? 7;

  return {
    dailyTasks,
    focusTopics,
    intensityLevel,
    weeklyStructure: buildWeeklyStructure(horizonDays, intensityLevel, focusTopics),
    reviewKnowledgePointIds,
    practiceMix: buildPracticeMix(intensityLevel),
    rationale: buildRationale(input, signals, intensityLevel)
  };
}

export async function generateTrainingPlan(userId: string, input: Omit<TrainingPlannerInput, "userId"> = {}): Promise<TrainingPlan> {
  const plan = await buildTrainingPlan({ ...input, userId });

  return {
    dailyTasks: plan.dailyTasks,
    focusTopics: plan.focusTopics,
    intensityLevel: plan.intensityLevel
  };
}
