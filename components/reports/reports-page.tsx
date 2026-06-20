"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import type { LearningPath } from "@/lib/learning/path";
import type { UserLearningProfile } from "@/lib/learning/profile";
import type { LearningReport } from "@/types";

const periodLabel = {
  daily: "每日总结",
  weekly: "每周报告",
  monthly: "每月报告"
} as const;

const emptyReport: LearningReport = {
  id: "empty-report",
  userId: "",
  period: "weekly",
  title: "暂无学习报告数据",
  generatedAt: new Date().toISOString(),
  studyHours: 0,
  reviewCompletionRate: 0,
  mistakeCount: 0,
  englishWeaknesses: [],
  masterySummary: "当前数据库还没有足够数据生成学习报告。",
  nextSuggestions: []
};

const emptyProfile: UserLearningProfile = {
  weakestSubjects: [],
  strongestSubjects: [],
  errorPatterns: [],
  masteryTrend: [0, 0, 0, 0, 0, 0, 0],
  riskKnowledgePoints: []
};

const emptyPath: LearningPath = {
  todayTasks: [],
  requiredReviewKnowledgePoints: [],
  recommendedOrder: []
};

export function ReportsPage({
  reports = [],
  learningProfile = emptyProfile,
  learningPath = emptyPath,
  aiSuggestions = []
}: {
  reports?: LearningReport[];
  learningProfile?: UserLearningProfile;
  learningPath?: LearningPath;
  aiSuggestions?: string[];
}) {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const report = reports.find((item) => item.period === period) ?? reports[0] ?? emptyReport;
  const suggestions = aiSuggestions.length ? aiSuggestions : report.nextSuggestions;
  const profileSummary = [
    learningProfile.weakestSubjects.length ? `最弱学科：${learningProfile.weakestSubjects.join("、")}` : "最弱学科：暂无",
    learningProfile.strongestSubjects.length ? `优势学科：${learningProfile.strongestSubjects.join("、")}` : "优势学科：暂无",
    learningProfile.errorPatterns.length ? `主要错因：${learningProfile.errorPatterns.join("；")}` : "主要错因：暂无"
  ];
  const riskSummary = learningProfile.riskKnowledgePoints.length
    ? `高风险知识点集中在：${learningProfile.riskKnowledgePoints.slice(0, 5).join("、")}。今日建议按学习路径优先处理 ${learningPath.requiredReviewKnowledgePoints.length} 个必须复习知识点。`
    : "当前暂无明显高风险知识点，继续保持复习节奏。";
  const chartData = reports.map((item) => ({
    name: periodLabel[item.period],
    学习时长: item.studyHours,
    错题: item.mistakeCount,
    复习完成率: Math.round(item.reviewCompletionRate * 100)
  }));

  return (
    <div>
      <PageHeader
        eyebrow="学习报告"
        title="AI学习诊断报告"
        description="基于 Learning Profile、知识点、错题记录和复习任务生成个性化学习诊断。"
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap gap-2">
              {(["daily", "weekly", "monthly"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => setPeriod(item)}
                  className={`rounded-md px-4 py-2 text-sm transition ${
                    period === item ? "bg-primary text-slate-950" : "bg-white/6 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {periodLabel[item]}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title={report.title} subtitle={`生成时间：${new Date(report.generatedAt).toLocaleString("zh-CN")}`} />
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-md bg-white/5 p-4">
                <p className="text-2xl font-semibold text-slate-50">{report.studyHours}</p>
                <p className="text-sm text-slate-400">学习小时</p>
              </div>
              <div className="rounded-md bg-white/5 p-4">
                <p className="text-2xl font-semibold text-slate-50">{Math.round(report.reviewCompletionRate * 100)}%</p>
                <p className="text-sm text-slate-400">复习完成率</p>
              </div>
              <div className="rounded-md bg-white/5 p-4">
                <p className="text-2xl font-semibold text-slate-50">{report.mistakeCount}</p>
                <p className="text-sm text-slate-400">错题数量</p>
              </div>
            </div>
            <div className="mt-5">
              <p className="mb-2 text-sm text-slate-300">学习风险分析</p>
              <Progress value={Math.round(report.reviewCompletionRate * 100)} />
              <p className="mt-3 text-sm leading-6 text-slate-400">{report.masterySummary}</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">{riskSummary}</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="错题趋势与复习完成率" />
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94A3B8" />
                  <YAxis stroke="#94A3B8" />
                  <Tooltip
                    contentStyle={{
                      background: "#0B1C22",
                      border: "1px solid rgba(148,210,203,0.18)",
                      borderRadius: 8,
                      color: "#E9FBF7"
                    }}
                  />
                  <Bar dataKey="学习时长" fill="#27D3B7" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="错题" fill="#F2C94C" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="复习完成率" fill="#2AA7FF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="学习画像总结" />
            <div className="space-y-3">
              {profileSummary.map((item) => (
                <div key={item} className="rounded-md bg-white/5 p-3 text-sm leading-6 text-slate-300">
                  {item}
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {learningPath.recommendedOrder.slice(0, 3).map((item) => <Badge key={item} tone="amber">{item}</Badge>)}
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="下一步学习建议（AI生成）" />
            <div className="space-y-3">
              {suggestions.map((item) => (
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
