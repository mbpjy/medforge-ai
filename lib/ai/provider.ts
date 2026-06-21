import { friendlyErrors } from "@/lib/utils/errors";
import type { AIAnalysisResult, AIMessage, KnowledgePoint, Question } from "@/types";

export interface AIProvider {
  chat(messages: AIMessage[]): Promise<string>;
  analyzeFile(content: string): Promise<AIAnalysisResult>;
  extractKnowledgePoints(content: string): Promise<KnowledgePoint[]>;
  analyzeEnglish(content: string): Promise<AIAnalysisResult>;
  explainQuestion(question: Question, userAnswer: string[]): Promise<string>;
  generateLearningReport(data: unknown): Promise<string>;
}

export interface AIServiceStatus {
  provider: "deepseek" | "mock";
  model: string;
  hasApiKey: boolean;
  status: "connected" | "mock";
}

const defaultModel = "deepseek-chat";
const maxPromptChars = 16000;
const unassignedUserId = "";

const medicalSystemPrompt =
  "你是 MedForge AI 的医学学习助手，面向医学生和医学考研学生。回答必须使用简体中文，强调循证、学习路径、错因定位和安全边界；不要伪造权威题源或临床诊疗结论。";

function trimForPrompt(content: string) {
  return content.trim().slice(0, maxPromptChars);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readStringArray(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;

  const items = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
  return items.length ? items : fallback;
}

function parseJsonFromText(text: string): unknown {
  const trimmed = text.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
    if (fenced) {
      try {
        return JSON.parse(fenced);
      } catch {
        // Continue with bracket extraction below.
      }
    }

    const objectStart = trimmed.indexOf("{");
    const objectEnd = trimmed.lastIndexOf("}");
    const arrayStart = trimmed.indexOf("[");
    const arrayEnd = trimmed.lastIndexOf("]");

    const objectCandidate = objectStart >= 0 && objectEnd > objectStart ? trimmed.slice(objectStart, objectEnd + 1) : "";
    const arrayCandidate = arrayStart >= 0 && arrayEnd > arrayStart ? trimmed.slice(arrayStart, arrayEnd + 1) : "";
    const candidate = arrayCandidate && (!objectCandidate || arrayStart < objectStart) ? arrayCandidate : objectCandidate;

    if (candidate) {
      try {
        return JSON.parse(candidate);
      } catch {
        return null;
      }
    }

    return null;
  }
}

function fallbackAnalysis(title: string, summary: string): AIAnalysisResult {
  return {
    title,
    summary,
    keyPoints: [
      "先定位核心概念，再把机制链条拆成可复述步骤。",
      "把知识点连接到资料来源和下次复习时间。",
      "遇到临床题时区分诊断依据、危险因素和处理原则。"
    ],
    suggestions: ["用 3 分钟口头复述本节重点。", "从错题中回查关联知识点。", "把模糊知识点加入今日复习计划。"],
    risks: ["当前为学习辅助内容，不替代教材、指南或教师讲授。"]
  };
}

function normalizeAnalysis(raw: unknown, fallbackSummary: string, fallbackTitle: string): AIAnalysisResult {
  const record = isRecord(raw) ? raw : {};

  return {
    title: readString(record.title, fallbackTitle),
    summary: readString(record.summary, fallbackSummary),
    keyPoints: readStringArray(record.keyPoints ?? record.key_points, ["资料摘要", "关键考点", "复习路径"]),
    suggestions: readStringArray(record.suggestions, ["保存为知识点", "加入复习计划", "生成关联题目讲解"]),
    risks: readStringArray(record.risks, ["学习辅助内容需结合教材、指南和教师讲授。"])
  };
}

function normalizeImportance(value: unknown): 1 | 2 | 3 | 4 | 5 {
  const numeric = typeof value === "number" ? value : Number(value);
  const clamped = Math.min(5, Math.max(1, Number.isFinite(numeric) ? Math.round(numeric) : 3));
  return clamped as 1 | 2 | 3 | 4 | 5;
}

function normalizeMasteryLevel(value: unknown): KnowledgePoint["masteryLevel"] {
  return value === "mastered" || value === "fuzzy" || value === "unknown" ? value : "unknown";
}

function createKnowledgePoint(draft: unknown, index: number, fallbackText: string): KnowledgePoint {
  const record = isRecord(draft) ? draft : {};
  const title = readString(record.title, `AI 提取知识点 ${index + 1}`);
  const tags = readStringArray(record.tags, ["AI提取"]);

  return {
    id: `ai-kp-${Date.now()}-${index}`,
    userId: unassignedUserId,
    title,
    subject: readString(record.subject, "医学综合"),
    tags,
    importance: normalizeImportance(record.importance),
    masteryLevel: normalizeMasteryLevel(record.masteryLevel ?? record.mastery_level),
    relatedQuestionIds: [],
    nextReviewAt: new Date(Date.now() + (index + 1) * 24 * 60 * 60 * 1000).toISOString(),
    summary: readString(record.summary, fallbackText.slice(0, 180) || "DeepSeek 已从资料中提取该知识点。"),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function extractDrafts(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (isRecord(raw) && Array.isArray(raw.knowledgePoints)) return raw.knowledgePoints;
  if (isRecord(raw) && Array.isArray(raw.knowledge_points)) return raw.knowledge_points;
  return [];
}

function localKnowledgePoints(content: string): KnowledgePoint[] {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .filter((line) => line.length >= 4)
    .slice(0, 3);

  const titles = lines.length ? lines : ["资料核心概念", "机制链条", "易错考点"];
  return titles.map((title, index) =>
    createKnowledgePoint(
      {
        title: title.slice(0, 36),
        subject: "医学综合",
        tags: ["本地提取"],
        importance: 3,
        summary: content.slice(index * 120, index * 120 + 180)
      },
      index,
      content
    )
  );
}

class LocalFallbackAIProvider implements AIProvider {
  async chat(messages: AIMessage[]): Promise<string> {
    const lastMessage = messages[messages.length - 1]?.content ?? "请给出学习建议";
    return [
      friendlyErrors.missingApiKey,
      `你刚才的问题是：“${lastMessage.slice(0, 80)}”。`,
      "建议先确认所属学科，再按“概念定义 -> 机制路径 -> 常见题眼 -> 易错点”四步整理。"
    ].join("\n");
  }

  async analyzeFile(content: string): Promise<AIAnalysisResult> {
    return fallbackAnalysis("资料解析摘要", `已基于本地模式提取资料重点：${content.slice(0, 120) || "医学资料内容"}。`);
  }

  async extractKnowledgePoints(content: string): Promise<KnowledgePoint[]> {
    return localKnowledgePoints(content);
  }

  async analyzeEnglish(content: string): Promise<AIAnalysisResult> {
    return fallbackAnalysis("医学英语分析", `建议把 "${content.slice(0, 60) || "medical passage"}" 拆成主谓宾、从句和医学术语三层。`);
  }

  async explainQuestion(question: Question, userAnswer: string[]): Promise<string> {
    const selected = userAnswer.join("、") || "未选择";
    return `当前运行于 Mock 模式。本题考点是「${question.subject} - ${question.chapter}」。你选择了 ${selected}，正确答案为 ${question.correctOptionIds.join("、")}。${question.analysis} 建议回到关联知识点，按题干关键词和机制顺序重新复述。`;
  }

  async generateLearningReport(): Promise<string> {
    return "当前运行于 Mock 模式。本阶段学习整体稳定。建议把生理学循环系统、药理降压药和内科学高血压合并成心血管专题复习，并对病理学炎症错题进行机制链条复盘。";
  }
}

export class DeepSeekProvider implements AIProvider {
  private readonly baseURL = process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com";
  private readonly model = process.env.DEEPSEEK_MODEL || defaultModel;
  private readonly apiKey = process.env.DEEPSEEK_API_KEY || "";
  private fallback?: LocalFallbackAIProvider;

  private getFallback() {
    this.fallback ??= new LocalFallbackAIProvider();
    return this.fallback;
  }

  private getChatCompletionsURL() {
    const baseURL = this.baseURL.replace(/\/$/, "");
    return baseURL.endsWith("/v1") ? `${baseURL}/chat/completions` : `${baseURL}/v1/chat/completions`;
  }

  private async request(messages: AIMessage[]): Promise<string> {
    if (!this.apiKey) {
      return this.getFallback().chat(messages);
    }

    try {
      const response = await fetch(this.getChatCompletionsURL(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "system", content: medicalSystemPrompt }, ...messages],
          temperature: 0.3
        })
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`DeepSeek request failed with status ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      return data.choices?.[0]?.message?.content?.trim() || friendlyErrors.aiUnavailable;
    } catch (error) {
      console.error("[MedForge AI] DeepSeek request failed:", error);
      return friendlyErrors.aiUnavailable;
    }
  }

  async chat(messages: AIMessage[]): Promise<string> {
    return this.request(messages);
  }

  async analyzeFile(content: string): Promise<AIAnalysisResult> {
    const source = trimForPrompt(content);
    const response = await this.request([
      {
        role: "user",
        content: `请分析这份医学学习资料。只返回 JSON，不要使用 Markdown。JSON 字段为 title、summary、keyPoints、suggestions、risks。资料文本：\n${source}`
      }
    ]);

    return normalizeAnalysis(parseJsonFromText(response), response, "AI 资料分析");
  }

  async extractKnowledgePoints(content: string): Promise<KnowledgePoint[]> {
    const source = trimForPrompt(content);
    const response = await this.request([
      {
        role: "user",
        content: `请从下面资料中抽取 3 到 6 个医学知识点。只返回 JSON，不要使用 Markdown。格式为 {"knowledgePoints":[{"title":"...","subject":"...","tags":["..."],"importance":1-5,"masteryLevel":"unknown","summary":"..."}]}。资料文本：\n${source}`
      }
    ]);
    const drafts = extractDrafts(parseJsonFromText(response));

    if (!drafts.length) {
      return [createKnowledgePoint({ title: "AI 提取知识点", subject: "医学综合", tags: ["DeepSeek"], importance: 3, summary: response }, 0, response)];
    }

    return drafts.slice(0, 6).map((draft, index) => createKnowledgePoint(draft, index, response));
  }

  async analyzeEnglish(content: string): Promise<AIAnalysisResult> {
    const response = await this.request([
      {
        role: "user",
        content: `请分析这段医学英语。只返回 JSON，不要使用 Markdown。JSON 字段为 title、summary、keyPoints、suggestions、risks。内容：\n${trimForPrompt(content)}`
      }
    ]);

    return normalizeAnalysis(parseJsonFromText(response), response, "医学英语分析");
  }

  async explainQuestion(question: Question, userAnswer: string[]): Promise<string> {
    return this.request([
      {
        role: "user",
        content: `请讲解这道题，不要伪造来源。题目：${question.stem}\n选项：${question.options
          .map((option) => `${option.label}. ${option.content}`)
          .join("\n")}\n用户答案：${userAnswer.join("、")}\n正确答案：${question.correctOptionIds.join("、")}\n解析：${question.analysis}`
      }
    ]);
  }

  async generateLearningReport(data: unknown): Promise<string> {
    return this.request([
      {
        role: "user",
        content: `请基于以下学习数据生成阶段性医学学习报告，包含薄弱点和下一阶段建议：\n${JSON.stringify(data)}`
      }
    ]);
  }
}

export function getAIServiceStatus(): AIServiceStatus {
  const hasApiKey = Boolean(process.env.DEEPSEEK_API_KEY?.trim());

  return {
    provider: hasApiKey ? "deepseek" : "mock",
    model: process.env.DEEPSEEK_MODEL || defaultModel,
    hasApiKey,
    status: hasApiKey ? "connected" : "mock"
  };
}

export function getAIStatusLabel(status: Pick<AIServiceStatus, "status" | "hasApiKey">) {
  return status.status === "connected" && status.hasApiKey ? "DeepSeek 已连接" : "当前运行于 Mock 模式";
}

export function getAIProvider(): AIProvider {
  return getAIServiceStatus().hasApiKey ? new DeepSeekProvider() : new LocalFallbackAIProvider();
}
