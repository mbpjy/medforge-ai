"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BookOpenCheck, Clock3, FileText, GraduationCap, Languages, Target, TrendingUp, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import type { LearningPath } from "@/lib/learning/path";
import type { UserLearningProfile } from "@/lib/learning/profile";
import type { DashboardStats, FileResource, KnowledgePoint, ReviewTask, User } from "@/types";

export function DashboardPage({
  user,
  stats,
  files,
  knowledgePoints,
  reviewTasks,
  learningProfile,
  learningPath
}: {
  user: User;
  stats: DashboardStats;
  files: FileResource[];
  knowledgePoints: KnowledgePoint[];
  reviewTasks: ReviewTask[];
  learningProfile: UserLearningProfile;
  learningPath: LearningPath;
}) {
  const statCards = [
    { label: "今日学习任务", value: stats.todayStudyTasks, unit: "项", icon: Target, tone: "green" as const },
    { label: "今日复习任务", value: stats.todayReviewTasks, unit: "项", icon: Clock3, tone: "cyan" as const },
    { label: "错题数量", value: stats.totalMistakes, unit: "题", icon: TriangleAlert, tone: "amber" as const },
    { label: "文件数量", value: files.length, unit: "份", icon: GraduationCap, tone: "slate" as const }
  ];
  const weekLabels = ["6天前", "5天前", "4天前", "3天前", "2天前", "昨天", "今天"];
  const profileTrend = learningProfile.masteryTrend.map((value, index) => ({
    day: weekLabels[index] ?? `D${index + 1}`,
    mastery: value,
    reviews: stats.trend[index]?.reviews ?? 0
  }));
  const highRiskKnowledge = learningProfile.riskKnowledgePoints
    .slice(0, 4)
    .map((title) => knowledgePoints.find((item) => item.title === title) ?? null);
  const intelligenceCards = [
    {
      title: "最弱学科",
      items: learningProfile.weakestSubjects.length ? learningProfile.weakestSubjects : ["暂无薄弱学科"]
    },
    {
      title: "高风险知识点",
      items: learningProfile.riskKnowledgePoints.length ? learningProfile.riskKnowledgePoints.slice(0, 3) : ["暂无高风险知识点"]
    },
    {
      title: "遗忘风险Top5",
      items: learningPath.requiredReviewKnowledgePoints.length ? learningPath.requiredReviewKnowledgePoints : ["暂无必须复习知识点"]
    }
  ];

  return (
    <div>
      <PageHeader
        eyebrow="MedForge AI V3"
        title={`欢迎回来，${user.name}，继续你的医学进阶计划`}
        description="今天优先处理高权重知识点、逾期复习和最近错题，把资料学习、题库训练和间隔复习连起来。"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <div className="flex items-center justify-between">
                <Badge tone={stat.tone}>{stat.label}</Badge>
                <Icon className="h-5 w-5 text-slate-400" />
              </div>
              <div className="mt-4 flex items-end gap-2">
                <span className="text-3xl font-semibold text-slate-50">{stat.value}</span>
                <span className="pb-1 text-sm text-slate-400">{stat.unit}</span>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="学习趋势（7天）" subtitle={`本周完成复习 ${stats.weekStudyHours} 项`} />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={profileTrend}>
                <defs>
                  <linearGradient id="hoursGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#27D3B7" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#27D3B7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                <XAxis dataKey="day" stroke="#94A3B8" />
                <YAxis stroke="#94A3B8" />
                <Tooltip
                  contentStyle={{
                    background: "#0B1C22",
                    border: "1px solid rgba(148,210,203,0.18)",
                    borderRadius: 8,
                    color: "#E9FBF7"
                  }}
                />
                <Area type="monotone" dataKey="mastery" name="掌握趋势" stroke="#27D3B7" fill="url(#hoursGradient)" />
                <Area type="monotone" dataKey="reviews" name="复习次数" stroke="#2AA7FF" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="知识点掌握度" subtitle="Learning Profile 高风险知识点" />
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-slate-300">总掌握率</span>
                <span className="text-primary">{stats.masteryRate}%</span>
              </div>
              <Progress value={stats.masteryRate} />
            </div>
            {highRiskKnowledge.map((item, index) => (
              <div key={item?.id ?? learningProfile.riskKnowledgePoints[index]} className="flex items-start justify-between gap-3 rounded-md bg-white/5 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-100">{item?.title ?? learningProfile.riskKnowledgePoints[index]}</p>
                  <p className="mt-1 text-xs text-slate-400">{item?.subject ?? "画像风险识别"}</p>
                </div>
                <Badge tone={item?.masteryLevel === "mastered" ? "green" : item?.masteryLevel === "fuzzy" ? "amber" : "red"}>
                  {item?.masteryLevel === "mastered" ? "已掌握" : item?.masteryLevel === "fuzzy" ? "模糊" : "风险"}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="最近上传资料" subtitle="文件学习中心同步" />
          <div className="space-y-3">
            {files.slice(0, 3).map((file) => (
              <div key={file.id} className="flex items-center gap-3 rounded-md bg-white/5 p-3">
                <FileText className="h-5 w-5 text-secondary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-100">{file.title}</p>
                  <p className="text-xs text-slate-500">{file.fileType} · {file.sizeLabel}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="今日复习任务" subtitle="含逾期与今日到期" />
          <div className="space-y-3">
            {reviewTasks
              .filter((task) => task.status !== "upcoming")
              .map((task) => (
                <div key={task.id} className="rounded-md bg-white/5 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-100">{task.title}</p>
                    <Badge tone={task.status === "overdue" ? "red" : "green"}>
                      {task.status === "overdue" ? "逾期" : task.status === "completed" ? "已完成" : "今日"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">第 {task.stage} 轮 · {task.subject}</p>
                </div>
              ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="专项进度" subtitle="英语、院校与阶段反馈" />
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
                <span className="flex items-center gap-2"><Languages className="h-4 w-4" /> AI 学习进度</span>
                <span>{stats.englishProgress}%</span>
              </div>
              <Progress value={stats.englishProgress} />
            </div>
            <div className="flex items-center justify-between rounded-md bg-white/5 p-3">
              <span className="flex items-center gap-2 text-sm text-slate-300"><GraduationCap className="h-4 w-4" /> 目标院校</span>
              <Badge tone="cyan">{stats.targetSchoolCount} 所</Badge>
            </div>
            <div className="flex items-center justify-between rounded-md bg-white/5 p-3">
              <span className="flex items-center gap-2 text-sm text-slate-300"><BookOpenCheck className="h-4 w-4" /> 阶段</span>
              <Badge tone="green">{user.currentStage}</Badge>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Learning Profile 智能建议" subtitle="User行为 → DB → Profile → Path → Dashboard" />
        <div className="grid gap-3 md:grid-cols-3">
          {intelligenceCards.map((card) => (
            <div key={card.title} className="rounded-md border border-white/10 bg-white/5 p-4 text-sm leading-6 text-slate-300">
              <TrendingUp className="mb-3 h-5 w-5 text-primary" />
              <p className="mb-2 font-medium text-slate-100">{card.title}</p>
              <div className="space-y-2">
                {card.items.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
