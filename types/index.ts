export type UserRole = "student" | "teacher" | "admin";
export type FileStatus = "pending" | "parsing" | "completed" | "failed";
export type MasteryLevel = "mastered" | "fuzzy" | "unknown";
export type ReviewStatus = "due" | "overdue" | "upcoming" | "completed";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type QuestionType = "single" | "multiple";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  targetExam: string;
  currentStage: string;
  createdAt: string;
  updatedAt: string;
}

export interface FileResource {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileType: string;
  sizeLabel: string;
  status: FileStatus;
  uploadedAt: string;
  summary: string;
  chapters: string[];
  extractedKnowledgePointIds: string[];
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  fileResourceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  userId: string;
  conversationId: string;
  role: "system" | "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface KnowledgePoint {
  id: string;
  userId: string;
  title: string;
  subject: string;
  tags: string[];
  importance: 1 | 2 | 3 | 4 | 5;
  masteryLevel: MasteryLevel;
  sourceFileId?: string;
  relatedQuestionIds: string[];
  nextReviewAt: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewTask {
  id: string;
  userId: string;
  knowledgePointId: string;
  title: string;
  subject: string;
  stage: number;
  masteryLevel: MasteryLevel;
  scheduledAt: string;
  status: ReviewStatus;
}

export interface EnglishItem {
  id: string;
  userId: string;
  term: string;
  translation: string;
  type: "vocabulary" | "grammar" | "sentence";
  root?: string;
  affix?: string;
  example: string;
  note: string;
  masteryLevel: MasteryLevel;
  nextReviewAt: string;
}

export interface QuestionOption {
  id: string;
  label: string;
  content: string;
}

export interface Question {
  id: string;
  subject: string;
  chapter: string;
  difficulty: QuestionDifficulty;
  type: QuestionType;
  stem: string;
  options: QuestionOption[];
  correctOptionIds: string[];
  analysis: string;
  sourceProvider: string;
  relatedKnowledgePointIds: string[];
}

export interface UserQuestionRecord {
  id: string;
  userId: string;
  questionId: string;
  selectedOptionIds: string[];
  isCorrect: boolean;
  mistakeReason?: string;
  aiAnalysis?: string;
  lastAnsweredAt: string;
}

export interface School {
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
  infoUpdatedAt: string;
  admissionScore?: number;
  ranking?: number;
  scoreYear?: number;
}

export interface UserSchoolTarget {
  id: string;
  userId: string;
  schoolId: string;
  targetMajor: string;
  priority: "冲刺" | "稳妥" | "保底";
  note: string;
}

export interface LearningReport {
  id: string;
  userId: string;
  period: "daily" | "weekly" | "monthly";
  title: string;
  generatedAt: string;
  studyHours: number;
  reviewCompletionRate: number;
  mistakeCount: number;
  englishWeaknesses: string[];
  masterySummary: string;
  nextSuggestions: string[];
}

export interface DashboardStats {
  userId: string;
  todayStudyTasks: number;
  todayReviewTasks: number;
  totalMistakes: number;
  englishProgress: number;
  targetSchoolCount: number;
  examCountdownDays: number;
  weekStudyHours: number;
  masteryRate: number;
  trend: Array<{ day: string; hours: number; reviews: number }>;
}

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIAnalysisResult {
  title: string;
  summary: string;
  keyPoints: string[];
  suggestions: string[];
  risks?: string[];
}
