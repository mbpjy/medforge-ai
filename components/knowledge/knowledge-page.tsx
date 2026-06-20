"use client";

import { useMemo, useState } from "react";
import { Filter, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import type { FileResource, KnowledgePoint } from "@/types";

const masteryLabels = {
  mastered: "已掌握",
  fuzzy: "模糊",
  unknown: "不会"
};

export function KnowledgePage({
  initialFiles = [],
  initialKnowledgePoints = []
}: {
  initialFiles?: FileResource[];
  initialKnowledgePoints?: KnowledgePoint[];
}) {
  const [subject, setSubject] = useState("全部");
  const [mastery, setMastery] = useState("全部");
  const [tag, setTag] = useState("全部");
  const knowledgePoints = initialKnowledgePoints;
  const files = initialFiles;
  const availableSubjects = Array.from(new Set(knowledgePoints.map((item) => item.subject)));

  const allTags = Array.from(new Set(knowledgePoints.flatMap((item) => item.tags)));
  const filtered = useMemo(
    () =>
      knowledgePoints.filter((item) => {
        const subjectMatch = subject === "全部" || item.subject === subject;
        const masteryMatch = mastery === "全部" || item.masteryLevel === mastery;
        const tagMatch = tag === "全部" || item.tags.includes(tag);
        return subjectMatch && masteryMatch && tagMatch;
      }),
    [knowledgePoints, mastery, subject, tag]
  );

  const masteredRate = Math.round((knowledgePoints.filter((item) => item.masteryLevel === "mastered").length / Math.max(1, knowledgePoints.length)) * 100);

  return (
    <div>
      <PageHeader
        eyebrow="医学知识库"
        title="知识点、资料和题目关系图谱雏形"
        description="按学科、标签、掌握度和复习时间管理知识点，后续可接入 pgvector、Qdrant、Pinecone 或知识图谱。"
      />

      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Filter className="h-4 w-4 text-primary" />筛选</span>} subtitle="学科、标签、掌握程度" />
          <div className="space-y-4">
            <label className="block text-sm text-slate-300">
              学科
              <select value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
                <option>全部</option>
                {availableSubjects.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="block text-sm text-slate-300">
              标签
              <select value={tag} onChange={(event) => setTag(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
                <option>全部</option>
                {allTags.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="block text-sm text-slate-300">
              掌握程度
              <select value={mastery} onChange={(event) => setMastery(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
                <option>全部</option>
                <option value="mastered">已掌握</option>
                <option value="fuzzy">模糊</option>
                <option value="unknown">不会</option>
              </select>
            </label>
            <div className="rounded-md bg-white/5 p-4">
              <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
                <span>整体掌握</span>
                <span>{masteredRate}%</span>
              </div>
              <Progress value={masteredRate} />
            </div>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((item) => {
            const sourceFile = files.find((file) => file.id === item.sourceFileId);
            return (
              <Card key={item.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-primary">{item.subject}</p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-50">{item.title}</h2>
                  </div>
                  <Badge tone={item.masteryLevel === "mastered" ? "green" : item.masteryLevel === "fuzzy" ? "amber" : "red"}>
                    {masteryLabels[item.masteryLevel]}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-400">{item.summary}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {item.tags.map((itemTag) => <Badge key={itemTag}>{itemTag}</Badge>)}
                  <Badge tone="amber">重要度 {item.importance}</Badge>
                </div>
                <div className="mt-4 space-y-2 rounded-md bg-white/5 p-3 text-sm text-slate-400">
                  <p className="flex items-center gap-2"><Link2 className="h-4 w-4 text-secondary" /> 来源文件：{sourceFile?.title ?? "手动创建"}</p>
                  <p>下次复习：{new Date(item.nextReviewAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
                  <p>关联题目：{item.relatedQuestionIds.length} 道</p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
