"use client";

import { useMemo, useState } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type { KnowledgePoint, Question, UserQuestionRecord } from "@/types";

export function MistakesPage({
  records = [],
  questions = [],
  knowledgePoints = []
}: {
  records?: UserQuestionRecord[];
  questions?: Question[];
  knowledgePoints?: KnowledgePoint[];
}) {
  const [reason, setReason] = useState("全部");
  const wrongRecords = records.filter((record) => !record.isCorrect);
  const mistakeReasons = Array.from(new Set(wrongRecords.map((record) => record.mistakeReason).filter(Boolean))) as string[];

  const mistakes = useMemo(
    () =>
      wrongRecords.filter((record) => reason === "全部" || record.mistakeReason === reason),
    [reason, wrongRecords]
  );

  return (
    <div>
      <PageHeader
        eyebrow="错题本"
        title="按错因回溯知识点"
        description="把每次错误沉淀为可复习的知识缺口，区分概念、记忆、审题、临床推理和机制理解问题。"
      />

      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader title="错因分类" subtitle="筛选当前错题" />
          <div className="space-y-2">
            {["全部", ...mistakeReasons].map((item) => (
              <button
                key={item}
                onClick={() => setReason(item)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${
                  reason === item ? "bg-primary/14 text-primary" : "bg-white/5 text-slate-300 hover:bg-white/8"
                }`}
              >
                <span>{item}</span>
                <span>{item === "全部" ? wrongRecords.length : wrongRecords.filter((record) => record.mistakeReason === item).length}</span>
              </button>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          {mistakes.map((record) => {
            const question = questions.find((item) => item.id === record.questionId);
            if (!question) return null;
            const relatedKnowledge = knowledgePoints.filter((item) => question.relatedKnowledgePointIds.includes(item.id));

            return (
              <Card key={record.id}>
                <CardHeader
                  title={`${question.subject} · ${question.chapter}`}
                  subtitle={`上次作答：${new Date(record.lastAnsweredAt).toLocaleString("zh-CN")}`}
                  action={<Badge tone="red">{record.mistakeReason}</Badge>}
                />
                <p className="text-base leading-7 text-slate-50">{question.stem}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-md bg-danger/10 p-3">
                    <p className="text-xs text-danger">上次错误答案</p>
                    <p className="mt-1 text-sm text-slate-100">{record.selectedOptionIds.join("、")}</p>
                  </div>
                  <div className="rounded-md bg-primary/10 p-3">
                    <p className="text-xs text-primary">正确答案</p>
                    <p className="mt-1 text-sm text-slate-100">{question.correctOptionIds.join("、")}</p>
                  </div>
                </div>
                <div className="mt-4 rounded-md bg-white/5 p-4">
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-100">
                    <TriangleAlert className="h-4 w-4 text-accent" />
                    AI 错因分析
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{record.aiAnalysis}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {relatedKnowledge.map((item) => <Badge key={item.id} tone="cyan">{item.title}</Badge>)}
                </div>
                <Button className="mt-5" variant="secondary">
                  <RotateCcw className="h-4 w-4" />
                  重新练习
                </Button>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
