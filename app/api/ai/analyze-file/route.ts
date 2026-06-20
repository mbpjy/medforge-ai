import { NextResponse } from "next/server";
import { aiOrchestrator } from "@/core/engine/ai-orchestrator";
import type { UnifiedMedicalInputRequest } from "@/core/input/unified-input";
import { getAIServiceStatus } from "@/lib/ai/provider";
import { friendlyErrors } from "@/lib/utils/errors";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";

export const runtime = "nodejs";

async function readRequestPayload(request: Request): Promise<UnifiedMedicalInputRequest> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new Error("缺少上传文件。");
    }

    return { file };
  }

  const body = (await request.json()) as { content?: string };
  return { content: body.content ?? "", kind: "medical_case" };
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function fileTitle(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "");
}

export async function POST(request: Request) {
  try {
    const payload = await readRequestPayload(request);
    const user = await userRepository.getOrCreateDemoUser();
    const orchestrated = await aiOrchestrator.run({
      task: "analyze-file",
      userId: user.id,
      input: payload
    });
    const content = orchestrated.unifiedInput.content;
    const parsedFile = orchestrated.unifiedInput.parsedFile;

    if (!content.trim()) {
      return NextResponse.json(
        {
          step: "done",
          progress: 100,
          message: "未提取到可分析文本，已安全结束上传流程。",
          analysis: {
            title: "空内容安全解析",
            summary: "没有可分析文本。",
            keyPoints: [],
            suggestions: ["请上传包含清晰文字的 PDF、PPT、图片或 TXT 文件。"],
            risks: ["文件内容为空或无法识别。"]
          },
          knowledgePoints: [],
          reviewTasks: [],
          status: orchestrated.status
        },
        { status: 200 }
      );
    }

    const analysis = orchestrated.analysis ?? {
      title: "AI 资料分析",
      summary: orchestrated.response,
      keyPoints: ["统一 AI Orchestrator 已完成资料分析"],
      suggestions: ["保存学习记忆", "生成复习任务", "回到原文核对"]
    };
    const knowledgePoints = orchestrated.knowledgePoints ?? [];

    const savedFile = await fileRepository.create({
      userId: user.id,
      title: fileTitle(parsedFile?.fileName ?? analysis.title),
      fileName: parsedFile?.fileName ?? "pasted-content.txt",
      fileType: parsedFile?.fileType ?? "TXT",
      sizeLabel: parsedFile ? formatFileSize(new Blob([content]).size) : `${content.length} 字`,
      status: "completed",
      summary: analysis.summary,
      chapters: parsedFile?.chapters?.length ? parsedFile.chapters : analysis.keyPoints,
      extractedKnowledgePointIds: []
    });
    const savedKnowledgePoints = await knowledgeRepository.createMany(
      knowledgePoints.map((knowledgePoint) => ({
        ...knowledgePoint,
        userId: user.id,
        sourceFileId: savedFile.id
      }))
    );
    const savedFileWithKnowledge = await fileRepository.updateKnowledgePointIds(
      savedFile.id,
      savedKnowledgePoints.map((knowledgePoint) => knowledgePoint.id)
    );
    const reviewTasks = await reviewRepository.createPlanForKnowledgePoints(savedKnowledgePoints);

    return NextResponse.json({
      step: "done",
      progress: 100,
      message: "文件上传、解析、医学理解与 AI 分析已完成。",
      analysis,
      knowledgePoints: savedKnowledgePoints,
      fileResource: savedFileWithKnowledge,
      reviewTasks,
      parsedFile: parsedFile
        ? {
            fileName: parsedFile.fileName,
            fileType: parsedFile.fileType,
            type: parsedFile.type,
            safe: parsedFile.safe,
            warning: parsedFile.warning,
            chapters: parsedFile.chapters,
            textLength: parsedFile.text.length,
            structured: parsedFile.structured,
            qualityScore: parsedFile.qualityScore,
            needsEnhancement: parsedFile.needsEnhancement,
            needsDeepSeekRepair: parsedFile.needsDeepSeekRepair
          }
        : undefined,
      status: orchestrated.status
    });
  } catch (error) {
    console.error("[MedForge AI] analyze file api failed:", error);
    const message = error instanceof Error && error.message ? error.message : friendlyErrors.fileUploadFailed;
    return NextResponse.json(
      {
        step: "done",
        progress: 100,
        message: `文件处理进入安全 fallback：${message}`,
        analysis: {
          title: "文件安全处理",
          summary: "文件处理过程中出现异常，但 API 已进入安全 fallback，未中断服务。",
          keyPoints: ["文件处理 fallback", "未产生数据库写入结果", "可重新上传或转换格式后重试"],
          suggestions: ["重新上传文件", "转换为 PDF/TXT", "确认文件未加密"],
          risks: ["当前结果不包含完整文件正文。"]
        },
        knowledgePoints: [],
        reviewTasks: [],
        status: getAIServiceStatus()
      },
      { status: 200 }
    );
  }
}
