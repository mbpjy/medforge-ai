"use client";

import { useState } from "react";
import { Check, Clock, CalendarDays } from "lucide-react";
import { updateReviewAfterResult } from "@/lib/review/scheduler";
import type { MasteryLevel, ReviewTask } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

const statusCopy = {
  due: "今日复习",
  overdue: "逾期复习",
  upcoming: "未来复习",
  completed: "已完成"
};

function ReviewTaskCard({ task, onComplete }: { task: ReviewTask; onComplete: (task: ReviewTask, result: MasteryLevel) => void }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-primary">{task.subject}</p>
          <h3 className="mt-1 text-base font-semibold text-slate-50">{task.title}</h3>
        </div>
        <Badge tone={task.status === "overdue" ? "red" : task.status === "due" ? "green" : "slate"}>
          {statusCopy[task.status]}
        </Badge>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-slate-400">
        <p>复习阶段：第 {task.stage} 轮</p>
        <p>下次复习时间：{new Date(task.scheduledAt).toLocaleString("zh-CN")}</p>
        <p>当前掌握度：{task.masteryLevel === "mastered" ? "已掌握" : task.masteryLevel === "fuzzy" ? "模糊" : "不会"}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => onComplete(task, "mastered")}>
          <Check className="h-4 w-4" />
          已掌握
        </Button>
        <Button variant="ghost" onClick={() => onComplete(task, "fuzzy")}>模糊</Button>
        <Button variant="danger" onClick={() => onComplete(task, "unknown")}>不会</Button>
      </div>
    </div>
  );
}

export function ReviewPage({ initialTasks = [] }: { initialTasks?: ReviewTask[] }) {
  const [tasks, setTasks] = useState<ReviewTask[]>(initialTasks);

  async function completeTask(task: ReviewTask, result: MasteryLevel) {
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, result })
      });
      const data = (await response.json()) as { completedTask?: ReviewTask; nextTask?: ReviewTask };
      const nextTask = data.nextTask ?? updateReviewAfterResult(task, result);
      const completedTask = data.completedTask ?? { ...task, status: "completed" as const, masteryLevel: result };

      setTasks((current) =>
        current
          .map((item) => (item.id === task.id ? completedTask : item))
          .concat(nextTask)
      );
    } catch {
      const nextTask = updateReviewAfterResult(task, result);
      setTasks((current) =>
        current
          .map((item) => (item.id === task.id ? { ...item, status: "completed" as const, masteryLevel: result } : item))
          .concat(nextTask)
      );
    }
  }

  const overdue = tasks.filter((task) => task.status === "overdue");
  const due = tasks.filter((task) => task.status === "due");
  const upcoming = tasks.filter((task) => task.status === "upcoming");

  return (
    <div>
      <PageHeader
        eyebrow="艾宾浩斯复习计划"
        title="今日、逾期与未来复习"
        description="基础间隔为第 1、2、4、7、15、30 天。算法集中在 /lib/review/scheduler.ts，后续可替换 FSRS 或 Anki 策略。"
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Clock className="h-4 w-4 text-danger" />逾期复习</span>} subtitle={`${overdue.length} 项`} />
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />今日复习</span>} subtitle={`${due.length} 项`} />
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-secondary" />未来复习</span>} subtitle={`${upcoming.length} 项`} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="逾期复习" />
          <div className="space-y-3">
            {overdue.map((task) => <ReviewTaskCard key={task.id} task={task} onComplete={completeTask} />)}
          </div>
        </Card>
        <Card>
          <CardHeader title="今日复习" />
          <div className="space-y-3">
            {due.map((task) => <ReviewTaskCard key={task.id} task={task} onComplete={completeTask} />)}
          </div>
        </Card>
        <Card>
          <CardHeader title="未来复习" />
          <div className="space-y-3">
            {upcoming.slice(0, 4).map((task) => <ReviewTaskCard key={task.id} task={task} onComplete={completeTask} />)}
          </div>
        </Card>
      </div>
    </div>
  );
}
