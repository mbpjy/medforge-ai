"use client";

import { useMemo, useRef, useState } from "react";
import { BookMarked, Languages, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import type { EnglishItem } from "@/types";

const filters = [
  { label: "词汇学习", value: "vocabulary" },
  { label: "语法学习", value: "grammar" },
  { label: "长难句分析", value: "sentence" }
];

export function EnglishPage({ items = [] }: { items?: EnglishItem[] }) {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [filter, setFilter] = useState("vocabulary");
  const filteredItems = useMemo(() => items.filter((item) => item.type === filter), [filter, items]);
  const progress = Math.round((items.filter((item) => item.masteryLevel === "mastered").length / Math.max(1, items.length)) * 100);
  const vocabularyCount = items.filter((item) => item.type === "vocabulary").length;
  const weakCount = items.filter((item) => item.masteryLevel !== "mastered").length;
  const englishSuggestions = [
    `当前英语条目 ${items.length} 个，优先复习未掌握条目。`,
    `词汇条目 ${vocabularyCount} 个，可按 nextReviewAt 安排复习。`,
    `待巩固条目 ${weakCount} 个，建议结合原文语境复述。`
  ];

  async function uploadEnglishFile(file?: File) {
    if (!file) return;
    setUploadStatus("uploading");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/ai/analyze-file", { method: "POST", body: formData });
      const result = (await response.json()) as { success?: boolean; status?: string };
      setUploadStatus(response.ok && result.success && result.status === "uploaded" ? "success" : "error");
    } catch {
      setUploadStatus("error");
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  }

  const uploadLabel =
    uploadStatus === "uploading"
      ? "上传中"
      : uploadStatus === "success"
        ? "上传成功"
        : uploadStatus === "error"
          ? "上传失败"
          : "上传英语资料";

  return (
    <div>
      <PageHeader
        eyebrow="医学英语"
        title="词根词缀、病例句和错词复习"
        description="把专业词汇放回医学语境，围绕中英对照、长难句结构和记忆状态做专项训练。"
        action={
          <>
            <input
              ref={uploadInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.txt,.ppt,.pptx,.xls,.xlsx"
              onChange={(event) => void uploadEnglishFile(event.target.files?.[0])}
            />
            <Button variant="secondary" disabled={uploadStatus === "uploading"} onClick={() => uploadInputRef.current?.click()}>
              <UploadCloud className="h-4 w-4" />
              {uploadLabel}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setFilter(item.value)}
                  className={`rounded-md px-4 py-2 text-sm transition ${
                    filter === item.value ? "bg-primary text-slate-950" : "bg-white/6 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredItems.map((item) => (
              <Card key={item.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-primary">{item.translation}</p>
                    <h2 className="mt-1 text-xl font-semibold text-slate-50">{item.term}</h2>
                  </div>
                  <Badge tone={item.masteryLevel === "mastered" ? "green" : item.masteryLevel === "fuzzy" ? "amber" : "red"}>
                    {item.masteryLevel === "mastered" ? "已掌握" : item.masteryLevel === "fuzzy" ? "模糊" : "错词本"}
                  </Badge>
                </div>
                <div className="mt-4 grid gap-3 text-sm text-slate-400">
                  {item.root ? <p>词根：<span className="text-slate-100">{item.root}</span></p> : null}
                  {item.affix ? <p>词缀：<span className="text-slate-100">{item.affix}</span></p> : null}
                  <p className="rounded-md bg-white/5 p-3 leading-6">{item.example}</p>
                  <p className="leading-6">{item.note}</p>
                  <p>下次复习：{new Date(item.nextReviewAt).toLocaleDateString("zh-CN")}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Languages className="h-4 w-4 text-primary" />英语进度</span>} subtitle="生词本、错词本与复习建议" />
            <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
              <span>掌握进度</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-md bg-white/5 p-3">
                <p className="text-2xl font-semibold text-slate-50">{vocabularyCount}</p>
                <p className="text-xs text-slate-400">生词本</p>
              </div>
              <div className="rounded-md bg-white/5 p-3">
                <p className="text-2xl font-semibold text-slate-50">{weakCount}</p>
                <p className="text-xs text-slate-400">错词本</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><BookMarked className="h-4 w-4 text-secondary" />复习建议</span>} />
            <div className="space-y-3">
              {englishSuggestions.map((item) => (
                <div key={item} className="rounded-md bg-white/5 p-3 text-sm leading-6 text-slate-300">
                  {item}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
