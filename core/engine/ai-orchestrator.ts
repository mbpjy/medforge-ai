import { getAIProvider, getAIServiceStatus, type AIServiceStatus } from "@/lib/ai/provider";
import { answerWithRAG, buildContext, type RAGAnswer, type RAGContext } from "@/lib/rag/orchestrator";
import type { AIAnalysisResult, AIMessage, KnowledgePoint } from "@/types";
import { aiCache } from "@/core/cache/ai-cache";
import { normalizeUnifiedMedicalInput, type UnifiedMedicalInput, type UnifiedMedicalInputRequest } from "@/core/input/unified-input";
import { buildStructuredMedicalContext, type StructuredMedicalContext } from "@/core/intelligence/medical-intelligence-engine";
import { buildMedicalReasoningGraph, type MedicalReasoningGraph } from "@/core/reasoning/medical-reasoning-core";
import { routeMedicalMode, type ModeRoute } from "@/core/router/mode-router";
import { evaluateTrust, type TrustResult } from "@/core/trust/trust-engine";
import { serializeUserProfileContext } from "@/lib/user-profile/context";
import type { UserProfileData } from "@/lib/user-profile/types";
import { userProfileRepository } from "@/repositories/UserProfileRepository";

export type AIOrchestratorTask = "chat" | "analyze-file" | "learning-report" | "raw-chat";

export interface AIOrchestratorRequest {
  task: AIOrchestratorTask;
  input: UnifiedMedicalInputRequest;
  userId: string;
  messages?: AIMessage[];
  cache?: boolean;
  metadata?: Record<string, unknown>;
  userProfile?: UserProfileData;
}

export interface AIOrchestratorResult {
  task: AIOrchestratorTask;
  unifiedInput: UnifiedMedicalInput;
  structuredContext: StructuredMedicalContext;
  reasoningGraph: MedicalReasoningGraph;
  ragResult?: RAGAnswer;
  ragContext?: RAGContext;
  modeRoute: ModeRoute;
  trust: TrustResult;
  response: string;
  analysis?: AIAnalysisResult;
  knowledgePoints?: KnowledgePoint[];
  status: AIServiceStatus;
  userProfile: UserProfileData;
  fallbackUsed: boolean;
  cacheHits: {
    intelligence: boolean;
    reasoning: boolean;
    rag: boolean;
  };
  pipelineTrace: string[];
}

function fallbackAnalysis(content: string): AIAnalysisResult {
  return {
    title: "AI 资料分析",
    summary: `已进入统一 AI Orchestrator fallback。资料核心内容：${content.slice(0, 160) || "暂无可用文本"}。`,
    keyPoints: ["统一入口已接管请求", "建议回到原文核对核心概念", "可继续生成知识点和复习任务"],
    suggestions: ["整理概念定义", "复述机制链条", "加入复习计划"],
    risks: ["当前为 fallback 结果，请结合教材、课堂和指南核对。"]
  };
}

function fallbackKnowledgePoints(content: string, userId: string): KnowledgePoint[] {
  const now = new Date().toISOString();
  return [
    {
      id: `orchestrator-fallback-kp-${Date.now()}`,
      userId,
      title: content.slice(0, 24) || "资料核心知识点",
      subject: "医学综合",
      tags: ["OrchestratorFallback"],
      importance: 3,
      masteryLevel: "unknown",
      relatedQuestionIds: [],
      nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      summary: content.slice(0, 180) || "统一 AI fallback 生成的知识点。",
      createdAt: now,
      updatedAt: now
    }
  ];
}

function messagesFromRequest(request: AIOrchestratorRequest, input: UnifiedMedicalInput, userProfile: UserProfileData): AIMessage[] {
  const messages = request.messages?.length
    ? request.messages
    : input.messages?.length
      ? input.messages
      : [{ role: "user" as const, content: input.content }];

  return [
    {
      role: "system",
      content: `请严格结合以下用户资料调整回答，不得给出与用户目标和阶段无关的通用回答。\n${serializeUserProfileContext(userProfile)}`
    },
    ...messages
  ];
}

function pipelineTrace(task: AIOrchestratorTask) {
  return [
    "User Input",
    "Input Normalizer",
    "Semantic Engine",
    "Medical Reasoning Engine",
    task === "raw-chat" ? "RAG Engine bypassed for raw model completion" : "RAG Engine",
    "Trust Engine",
    "Mode Router",
    "Response Builder"
  ];
}

async function cached<T>(namespace: string, enabled: boolean, payload: unknown, factory: () => Promise<T> | T) {
  if (!enabled) {
    return {
      value: await factory(),
      hit: false
    };
  }

  return aiCache.getOrSet(aiCache.createKey(namespace, payload), factory);
}

async function runRAG(
  task: AIOrchestratorTask,
  input: UnifiedMedicalInput,
  userId: string,
  userProfile: UserProfileData
): Promise<{ ragResult?: RAGAnswer; ragContext?: RAGContext }> {
  if (task === "raw-chat") return {};

  if (task === "chat") {
    const ragResult = await answerWithRAG(input.content, userId, userProfile);
    return {
      ragResult,
      ragContext: ragResult.context
    };
  }

  const ragContext = await buildContext(input.content, userId, userProfile);
  return { ragContext };
}

async function runTaskResponse(
  request: AIOrchestratorRequest,
  input: UnifiedMedicalInput,
  userProfile: UserProfileData,
  ragResult?: RAGAnswer
) {
  const provider = getAIProvider();
  const profileContext = serializeUserProfileContext(userProfile);

  if (request.task === "chat") {
    return {
      response: ragResult?.answer ?? (await provider.chat(messagesFromRequest(request, input, userProfile)))
    };
  }

  if (request.task === "analyze-file") {
    const [analysis, knowledgePoints] = await Promise.all([
      provider.analyzeFile(`${profileContext}\n\n文件正文：\n${input.content}`),
      provider.extractKnowledgePoints(`${profileContext}\n\n文件正文：\n${input.content}`)
    ]);

    return {
      response: analysis.summary,
      analysis,
      knowledgePoints
    };
  }

  if (request.task === "learning-report") {
    const response = await provider.generateLearningReport({
      input: input.content,
      metadata: { ...(request.metadata ?? input.metadata), userProfile, profileInstructions: profileContext }
    });
    return { response };
  }

  const response = await provider.chat(messagesFromRequest(request, input, userProfile));
  return { response };
}

async function fallbackToBaseModel(
  request: AIOrchestratorRequest,
  input: UnifiedMedicalInput,
  userProfile: UserProfileData,
  error: unknown
) {
  console.error("[MedForge AI] AI Orchestrator pipeline failed, using base model fallback:", error);
  const provider = getAIProvider();

  if (request.task === "analyze-file") {
    try {
      const [analysis, knowledgePoints] = await Promise.all([
        provider.analyzeFile(`${serializeUserProfileContext(userProfile)}\n\n文件正文：\n${input.content}`),
        provider.extractKnowledgePoints(`${serializeUserProfileContext(userProfile)}\n\n文件正文：\n${input.content}`)
      ]);
      return { response: analysis.summary, analysis, knowledgePoints };
    } catch {
      const analysis = fallbackAnalysis(input.content);
      return {
        response: analysis.summary,
        analysis,
        knowledgePoints: fallbackKnowledgePoints(input.content, request.userId)
      };
    }
  }

  try {
    const response = await provider.chat(messagesFromRequest(request, input, userProfile));
    return { response };
  } catch {
    return {
      response: "AI Orchestrator fallback：当前 AI 服务暂时不可用，请稍后重试；医学学习问题可先按概念定义、机制链条、易错点进行复习。"
    };
  }
}

export class AIOrchestrator {
  async run(request: AIOrchestratorRequest): Promise<AIOrchestratorResult> {
    const cacheEnabled = request.cache !== false;
    const status = getAIServiceStatus();
    let userProfile: UserProfileData;
    try {
      userProfile = request.userProfile ?? (await userProfileRepository.getOrCreateForUser(request.userId));
    } catch (error) {
      console.error("[MedForge AI] user profile context load failed, using neutral profile:", error);
      userProfile = {
        userId: request.userId,
        name: "MedForge 学员",
        goal: "general",
        studyLevel: "intermediate",
        updatedAt: new Date(0).toISOString()
      };
    }
    const unifiedInput = await normalizeUnifiedMedicalInput(request.input);
    unifiedInput.userProfile = userProfile;
    unifiedInput.metadata = { ...unifiedInput.metadata, userProfile };
    let fallbackUsed = false;

    const intelligencePromise = cached("semantic", cacheEnabled, unifiedInput.content, () => buildStructuredMedicalContext(unifiedInput));
    const ragPromise = cached(
      "rag",
      cacheEnabled && request.task !== "raw-chat",
      { task: request.task, input: unifiedInput.content, userId: request.userId, userProfile },
      () => runRAG(request.task, unifiedInput, request.userId, userProfile)
    );

    const intelligenceResult = await intelligencePromise;
    const reasoningResult = await cached("reasoning", cacheEnabled, unifiedInput.content, () =>
      buildMedicalReasoningGraph(unifiedInput, intelligenceResult.value)
    );

    const modeRoute = routeMedicalMode(unifiedInput, intelligenceResult.value, reasoningResult.value);
    let ragCached: Awaited<typeof ragPromise>;
    try {
      ragCached = await ragPromise;
    } catch (error) {
      fallbackUsed = true;
      console.error("[MedForge AI] RAG engine failed, continuing with base model fallback path:", error);
      ragCached = {
        value: {},
        hit: false
      };
    }

    let ragResult = ragCached.value.ragResult;
    let ragContext = ragCached.value.ragContext;
    let responsePayload: Awaited<ReturnType<typeof runTaskResponse>>;

    try {
      responsePayload = await runTaskResponse(request, unifiedInput, userProfile, ragResult);
    } catch (error) {
      fallbackUsed = true;
      responsePayload = await fallbackToBaseModel(request, unifiedInput, userProfile, error);
    }

    let trust: TrustResult;
    try {
      trust = evaluateTrust({
        answer: responsePayload.response,
        ragContext,
        structuredContext: intelligenceResult.value,
        reasoningGraph: reasoningResult.value
      });
    } catch (error) {
      fallbackUsed = true;
      console.error("[MedForge AI] Trust engine failed, using heuristic fallback:", error);
      trust = {
        confidence: 0.35,
        safetyLevel: "needs_caution",
        evidenceStrength: 0,
        warnings: ["Trust Engine fallback：可信度评估失败，需人工核对。"]
      };
    }

    if (!ragContext && ragResult?.context) {
      ragContext = ragResult.context;
    }

    return {
      task: request.task,
      unifiedInput,
      structuredContext: intelligenceResult.value,
      reasoningGraph: reasoningResult.value,
      ragResult,
      ragContext,
      modeRoute,
      trust,
      response: responsePayload.response,
      analysis: responsePayload.analysis,
      knowledgePoints: responsePayload.knowledgePoints,
      status,
      userProfile,
      fallbackUsed,
      cacheHits: {
        intelligence: intelligenceResult.hit,
        reasoning: reasoningResult.hit,
        rag: ragCached.hit
      },
      pipelineTrace: pipelineTrace(request.task)
    };
  }
}

export const aiOrchestrator = new AIOrchestrator();
