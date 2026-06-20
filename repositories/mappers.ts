import type {
  EnglishItem,
  FileResource,
  FileStatus,
  KnowledgePoint,
  LearningReport,
  MasteryLevel,
  Question,
  QuestionDifficulty,
  QuestionOption,
  ReviewStatus,
  ReviewTask,
  School,
  User,
  UserQuestionRecord,
  UserRole
} from "@/types";

type PrismaUserLike = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  targetExam: string | null;
  currentStage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type PrismaFileLike = {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileType: string;
  sizeLabel: string | null;
  status: string;
  summary: string | null;
  chapters: string[];
  extractedKnowledgePointIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

type PrismaKnowledgeLike = {
  id: string;
  userId: string;
  title: string;
  subject: string;
  tags: string[];
  importance: number;
  masteryLevel: string;
  sourceFileId: string | null;
  relatedQuestionIds: string[];
  nextReviewAt: Date | null;
  summary: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type PrismaReviewLike = {
  id: string;
  userId: string;
  knowledgePointId: string;
  title: string;
  subject: string;
  stage: number;
  masteryLevel: string;
  scheduledAt: Date;
  status: string;
};

type PrismaEnglishLike = {
  id: string;
  userId: string;
  term: string;
  translation: string;
  type: string;
  root: string | null;
  affix: string | null;
  example: string | null;
  note: string | null;
  masteryLevel: string;
  nextReviewAt: Date | null;
};

type PrismaQuestionLike = {
  id: string;
  subject: string;
  chapter: string;
  difficulty: string;
  type: string;
  stem: string;
  options: unknown;
  correctOptionIds: string[];
  analysis: string;
  sourceProvider: string;
  relatedKnowledgePointIds: string[];
};

type PrismaQuestionRecordLike = {
  id: string;
  userId: string;
  questionId: string;
  selectedOptionIds: string[];
  isCorrect: boolean;
  mistakeReason: string | null;
  aiAnalysis: string | null;
  lastAnsweredAt: Date;
};

type PrismaSchoolLike = {
  id: string;
  name: string;
  region: string;
  specialties: string[];
  tags: string[];
  officialUrl: string;
  graduateUrl: string;
  admissionGuideUrl: string;
  majorCatalogUrl: string;
  cutoffUrl: string;
  admissionListUrl: string;
  transferNoticeUrl: string;
  tutorInfoUrl: string;
  infoUpdatedAt: Date;
};

type PrismaLearningReportLike = {
  id: string;
  userId: string;
  period: string;
  title: string;
  generatedAt: Date;
  studyHours: number;
  reviewCompletionRate: number;
  mistakeCount: number;
  englishWeaknesses: string[];
  masterySummary: string;
  nextSuggestions: string[];
};

export function toPrismaUserRole(role: UserRole) {
  return role.toUpperCase() as "STUDENT" | "TEACHER" | "ADMIN";
}

export function fromPrismaUser(user: PrismaUserLike): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.toLowerCase() as UserRole,
    avatarUrl: user.avatarUrl ?? undefined,
    targetExam: user.targetExam ?? "",
    currentStage: user.currentStage ?? "",
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString()
  };
}

export function toPrismaFileStatus(status: FileStatus) {
  return status.toUpperCase() as "PENDING" | "PARSING" | "COMPLETED" | "FAILED";
}

export function fromPrismaFile(file: PrismaFileLike): FileResource {
  return {
    id: file.id,
    userId: file.userId,
    title: file.title,
    fileName: file.fileName,
    fileType: file.fileType,
    sizeLabel: file.sizeLabel ?? "",
    status: file.status.toLowerCase() as FileStatus,
    uploadedAt: file.createdAt.toISOString(),
    summary: file.summary ?? "",
    chapters: file.chapters,
    extractedKnowledgePointIds: file.extractedKnowledgePointIds
  };
}

export function toPrismaMasteryLevel(level: MasteryLevel) {
  return level.toUpperCase() as "MASTERED" | "FUZZY" | "UNKNOWN";
}

export function fromPrismaMasteryLevel(level: string): MasteryLevel {
  const normalized = level.toLowerCase();
  return normalized === "mastered" || normalized === "fuzzy" || normalized === "unknown" ? normalized : "unknown";
}

function normalizeImportance(value: number): 1 | 2 | 3 | 4 | 5 {
  return Math.min(5, Math.max(1, Math.round(value))) as 1 | 2 | 3 | 4 | 5;
}

export function fromPrismaKnowledgePoint(knowledgePoint: PrismaKnowledgeLike): KnowledgePoint {
  return {
    id: knowledgePoint.id,
    userId: knowledgePoint.userId,
    title: knowledgePoint.title,
    subject: knowledgePoint.subject,
    tags: knowledgePoint.tags,
    importance: normalizeImportance(knowledgePoint.importance),
    masteryLevel: fromPrismaMasteryLevel(knowledgePoint.masteryLevel),
    sourceFileId: knowledgePoint.sourceFileId ?? undefined,
    relatedQuestionIds: knowledgePoint.relatedQuestionIds,
    nextReviewAt: (knowledgePoint.nextReviewAt ?? knowledgePoint.updatedAt).toISOString(),
    summary: knowledgePoint.summary ?? "",
    createdAt: knowledgePoint.createdAt.toISOString(),
    updatedAt: knowledgePoint.updatedAt.toISOString()
  };
}

export function toPrismaReviewStatus(status: ReviewStatus) {
  return status.toUpperCase() as "DUE" | "OVERDUE" | "UPCOMING" | "COMPLETED";
}

export function fromPrismaReviewStatus(status: string, scheduledAt: Date): ReviewStatus {
  const normalized = status.toLowerCase();

  if (normalized === "completed") return "completed";
  if (normalized === "due" || normalized === "overdue" || normalized === "upcoming") return normalized;

  const now = Date.now();
  const scheduled = scheduledAt.getTime();
  if (scheduled < now) return "overdue";
  if (new Date(scheduled).toDateString() === new Date(now).toDateString()) return "due";
  return "upcoming";
}

export function fromPrismaReviewTask(task: PrismaReviewLike): ReviewTask {
  return {
    id: task.id,
    userId: task.userId,
    knowledgePointId: task.knowledgePointId,
    title: task.title,
    subject: task.subject,
    stage: task.stage,
    masteryLevel: fromPrismaMasteryLevel(task.masteryLevel),
    scheduledAt: task.scheduledAt.toISOString(),
    status: fromPrismaReviewStatus(task.status, task.scheduledAt)
  };
}

export function fromPrismaEnglishItem(item: PrismaEnglishLike): EnglishItem {
  const type = item.type === "grammar" || item.type === "sentence" ? item.type : "vocabulary";

  return {
    id: item.id,
    userId: item.userId,
    term: item.term,
    translation: item.translation,
    type,
    root: item.root ?? undefined,
    affix: item.affix ?? undefined,
    example: item.example ?? "",
    note: item.note ?? "",
    masteryLevel: fromPrismaMasteryLevel(item.masteryLevel),
    nextReviewAt: (item.nextReviewAt ?? new Date()).toISOString()
  };
}

export function toPrismaQuestionDifficulty(difficulty: QuestionDifficulty) {
  return difficulty.toUpperCase() as "EASY" | "MEDIUM" | "HARD";
}

export function fromPrismaQuestionDifficulty(difficulty: string): QuestionDifficulty {
  const normalized = difficulty.toLowerCase();
  return normalized === "easy" || normalized === "hard" ? normalized : "medium";
}

function parseQuestionOptions(options: unknown): QuestionOption[] {
  if (!Array.isArray(options)) return [];

  return options
    .filter((option): option is Record<string, unknown> => typeof option === "object" && option !== null)
    .map((option, index) => ({
      id: typeof option.id === "string" ? option.id : String(index),
      label: typeof option.label === "string" ? option.label : String.fromCharCode(65 + index),
      content: typeof option.content === "string" ? option.content : ""
    }));
}

export function fromPrismaQuestion(question: PrismaQuestionLike): Question {
  return {
    id: question.id,
    subject: question.subject,
    chapter: question.chapter,
    difficulty: fromPrismaQuestionDifficulty(question.difficulty),
    type: question.type === "multiple" ? "multiple" : "single",
    stem: question.stem,
    options: parseQuestionOptions(question.options),
    correctOptionIds: question.correctOptionIds,
    analysis: question.analysis,
    sourceProvider: question.sourceProvider,
    relatedKnowledgePointIds: question.relatedKnowledgePointIds
  };
}

export function fromPrismaQuestionRecord(record: PrismaQuestionRecordLike): UserQuestionRecord {
  return {
    id: record.id,
    userId: record.userId,
    questionId: record.questionId,
    selectedOptionIds: record.selectedOptionIds,
    isCorrect: record.isCorrect,
    mistakeReason: record.mistakeReason ?? undefined,
    aiAnalysis: record.aiAnalysis ?? undefined,
    lastAnsweredAt: record.lastAnsweredAt.toISOString()
  };
}

export function fromPrismaSchool(school: PrismaSchoolLike): School {
  return {
    id: school.id,
    name: school.name,
    region: school.region,
    specialties: school.specialties,
    tags: school.tags,
    officialUrl: school.officialUrl,
    graduateUrl: school.graduateUrl,
    admissionGuideUrl: school.admissionGuideUrl,
    majorCatalogUrl: school.majorCatalogUrl,
    cutoffUrl: school.cutoffUrl,
    admissionListUrl: school.admissionListUrl,
    transferNoticeUrl: school.transferNoticeUrl,
    tutorInfoUrl: school.tutorInfoUrl,
    infoUpdatedAt: school.infoUpdatedAt.toISOString()
  };
}

export function fromPrismaLearningReport(report: PrismaLearningReportLike): LearningReport {
  const period = report.period.toLowerCase();

  return {
    id: report.id,
    userId: report.userId,
    period: period === "daily" || period === "monthly" ? period : "weekly",
    title: report.title,
    generatedAt: report.generatedAt.toISOString(),
    studyHours: report.studyHours,
    reviewCompletionRate: report.reviewCompletionRate,
    mistakeCount: report.mistakeCount,
    englishWeaknesses: report.englishWeaknesses,
    masterySummary: report.masterySummary,
    nextSuggestions: report.nextSuggestions
  };
}
