"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, FileUp, MessageSquareText, Save, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { AIAnalysisResult, FileResource, KnowledgePoint } from "@/types";

type AIStatus = {
  provider: "deepseek" | "mock";
  model: string;
  hasApiKey: boolean;
  status: "connected" | "mock" | "error";
  error?: { message: string };
};

type AnalyzeFileResponse = {
  success?: boolean;
  status?: "uploaded" | "error";
  aiStatus?: AIStatus;
  analysis?: AIAnalysisResult;
  fileResource?: FileResource;
  knowledgePoints?: KnowledgePoint[];
  parsedFile?: {
    fileName: string;
    fileType: string;
    chapters: string[];
    textLength: number;
  };
  message?: string;
};

const statusLabel = {
  pending: "待解析",
  parsing: "解析中",
  completed: "已完成",
  failed: "失败"
};

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function fileTitle(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "");
}

function aiStatusLabel(status: AIStatus) {
  if (status.status === "connected" && status.hasApiKey) return "DeepSeek 已连接";
  if (status.status === "error") return "AI 服务异常";
  return "当前运行于 Mock 模式";
}

export function FilesPage({
  initialFiles = [],
  initialKnowledgePoints = []
}: {
  initialFiles?: FileResource[];
  initialKnowledgePoints?: KnowledgePoint[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileResource[]>(initialFiles);
  const [selectedId, setSelectedId] = useState(initialFiles[0]?.id);
  const [question, setQuestion] = useState("");
  const [fileAnswer, setFileAnswer] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [serviceStatus, setServiceStatus] = useState<AIStatus | null>(null);
  const [generatedKnowledge, setGeneratedKnowledge] = useState<Record<string, KnowledgePoint[]>>({});
  const selectedFile = files.find((file) => file.id === selectedId) ?? files[0];

  const relatedKnowledge = useMemo(() => {
    if (!selectedFile) return [];
    return (
      generatedKnowledge[selectedFile.id] ??
      initialKnowledgePoints.filter((item) => selectedFile.extractedKnowledgePointIds.includes(item.id))
    );
  }, [generatedKnowledge, initialKnowledgePoints, selectedFile]);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((response) => response.json())
      .then((data: AIStatus) => setServiceStatus(data))
      .catch(() => setServiceStatus(null));
  }, []);

  async function uploadFile(file: File) {
    const id = `upload-${Date.now()}`;
    const now = new Date().toISOString();
    const pendingFile: FileResource = {
      id,
      userId: "",
      title: fileTitle(file.name),
      fileName: file.name,
      fileType: "上传文件",
      sizeLabel: formatFileSize(file.size),
      status: "parsing",
      uploadedAt: now,
      summary: "正在解析文件、提取文本并发送给 DeepSeek。",
      chapters: ["解析中"],
      extractedKnowledgePointIds: []
    };

    setFiles((current) => [pendingFile, ...current]);
    setSelectedId(id);
    setFileAnswer("");
    setUploadMessage("文件解析中...");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/ai/analyze-file", {
        method: "POST",
        body: formData
      });
      const data = (await response.json()) as AnalyzeFileResponse;

      if (!response.ok || !data.success || data.status !== "uploaded" || !data.analysis) {
        throw new Error(data.message || "文件分析失败。");
      }

      const knowledgePoints = data.knowledgePoints ?? [];
      const savedFileId = data.fileResource?.id ?? id;
      setGeneratedKnowledge((current) => ({ ...current, [savedFileId]: knowledgePoints }));
      if (data.aiStatus) setServiceStatus(data.aiStatus);

      setFiles((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...(data.fileResource ?? item),
                fileType: data.parsedFile?.fileType ?? item.fileType,
                status: "completed",
                summary: data.analysis?.summary ?? item.summary,
                chapters: data.parsedFile?.chapters?.length ? data.parsedFile.chapters : data.analysis?.keyPoints ?? item.chapters,
                extractedKnowledgePointIds: knowledgePoints.map((point) => point.id)
              }
            : item
          )
      );
      setSelectedId(savedFileId);
      setUploadMessage(`${data.aiStatus ? aiStatusLabel(data.aiStatus) : "AI 服务状态已更新"} · 已分析 ${data.parsedFile?.textLength ?? 0} 字文本`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "文件分析失败。";
      setFiles((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "failed",
                summary: message,
                chapters: ["解析失败"]
              }
            : item
        )
      );
      setUploadMessage(message);
    } finally {
      setIsUploading(false);
    }
  }

  async function askCurrentFile() {
    const content = question.trim();
    if (!content || !selectedFile || isAsking) return;

    setIsAsking(true);
    setFileAnswer("AI 正在基于当前资料回答...");

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: `请基于当前资料回答问题。\n资料标题：${selectedFile.title}\n资料摘要：${selectedFile.summary}\n关联知识点：${relatedKnowledge
                .map((item) => `${item.title}：${item.summary}`)
                .join("\n")}\n问题：${content}`
            }
          ]
        })
      });
      const data = (await response.json()) as { message?: string; status?: AIStatus };
      if (data.status) setServiceStatus(data.status);
      setFileAnswer(data.message || "AI 服务暂不可用，请稍后重试。");
    } catch {
      setFileAnswer("AI 服务暂不可用，请稍后重试。");
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept=".pdf,.docx,.pptx,.txt,.md,.markdown,.csv,.xlsx,.xls"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) uploadFile(file);
          event.currentTarget.value = "";
        }}
      />

      <PageHeader
        eyebrow="AI 资料学习中心"
        title="上传、解析并沉淀医学资料"
        description="上传后会解析文件、提取文本并发送给 DeepSeek 生成真实分析结果。图片 OCR 待接入专用 OCR 服务。"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {serviceStatus ? <Badge tone={serviceStatus.status === "connected" ? "green" : "amber"}>{aiStatusLabel(serviceStatus)}</Badge> : null}
            <Button onClick={() => inputRef.current?.click()} disabled={isUploading}>
              <UploadCloud className="h-4 w-4" />
              上传资料
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[0.95fr_1.4fr]">
        <div className="space-y-4">
          <Card
            className="border-dashed border-primary/35 bg-primary/8"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const file = event.dataTransfer.files?.[0];
              if (file) uploadFile(file);
            }}
          >
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <FileUp className="h-10 w-10 text-primary" />
              <h2 className="mt-4 text-lg font-semibold text-slate-50">拖拽或选择学习资料</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                支持 PDF、DOCX、PPTX、TXT、CSV、Excel 文本解析。上传后自动进入 DeepSeek 分析。
              </p>
              <Button className="mt-5" variant="secondary" onClick={() => inputRef.current?.click()} disabled={isUploading}>
                选择文件
              </Button>
              {uploadMessage ? <p className="mt-3 text-xs text-slate-400">{uploadMessage}</p> : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="文件列表" subtitle="解析状态与资料来源" />
            <div className="space-y-3">
              {files.map((file) => (
                <button
                  key={file.id}
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full rounded-md border p-3 text-left transition ${
                    selectedFile?.id === file.id
                      ? "border-primary/40 bg-primary/10"
                      : "border-white/10 bg-white/5 hover:bg-white/8"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{file.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {file.fileName} · {file.sizeLabel}
                      </p>
                    </div>
                    <Badge tone={file.status === "completed" ? "green" : file.status === "failed" ? "red" : "amber"}>
                      {statusLabel[file.status]}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          {selectedFile ? (
          <Card>
            <CardHeader
              title={selectedFile.title}
              subtitle={`${selectedFile.fileType} · 上传于 ${new Date(selectedFile.uploadedAt).toLocaleDateString("zh-CN")}`}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-md bg-white/5 p-4">
                <p className="text-sm font-medium text-slate-100">AI 文件摘要</p>
                <p className="mt-2 text-sm leading-6 text-slate-400">{selectedFile.summary}</p>
              </div>
              <div className="rounded-md bg-white/5 p-4">
                <p className="text-sm font-medium text-slate-100">章节结构</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedFile.chapters.map((chapter) => (
                    <Badge key={chapter} tone="cyan">
                      {chapter}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </Card>
          ) : null}

          {selectedFile ? (
          <Card>
            <CardHeader title="提取知识点" subtitle="可直接进入知识库与复习计划" />
            <div className="grid gap-3 md:grid-cols-2">
              {relatedKnowledge.map((item) => (
                <div key={item.id} className="rounded-md border border-white/10 bg-white/5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
                    <Badge tone={item.importance >= 5 ? "amber" : "green"}>重要度 {item.importance}</Badge>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{item.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.tags.map((tag) => (
                      <Badge key={tag}>{tag}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
          ) : null}

          {selectedFile ? (
          <Card>
            <CardHeader
              title="文件问答"
              subtitle="面向当前资料提问"
              action={
                <Button variant="secondary">
                  <Save className="h-4 w-4" />
                  保存学习记忆
                </Button>
              }
            />
            <div className="rounded-md bg-white/5 p-4 text-sm leading-6 text-slate-300">
              <CheckCircle2 className="mb-3 h-5 w-5 text-primary" />
              该资料已关联 {relatedKnowledge.length} 个知识点，可继续生成问答、错题讲解和复习卡片。
            </div>
            {fileAnswer ? <div className="mt-3 rounded-md bg-primary/8 p-4 text-sm leading-6 text-slate-300">{fileAnswer}</div> : null}
            <div className="mt-4 flex gap-2">
              <Input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="例如：心输出量如何受前负荷影响？" />
              <Button title="提交问题" onClick={askCurrentFile} disabled={isAsking}>
                <MessageSquareText className="h-4 w-4" />
              </Button>
            </div>
          </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
