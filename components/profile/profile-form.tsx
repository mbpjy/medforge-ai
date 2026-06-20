"use client";

import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StudyLevel, UserGoal, UserProfileData } from "@/lib/user-profile/types";

interface ProfileFormProps {
  initialProfile: UserProfileData;
  email: string;
}

const selectClassName =
  "focus-ring h-10 w-full rounded-md border border-white/10 bg-slate-900 px-3 text-sm text-slate-100";

export function ProfileForm({ initialProfile, email }: ProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: initialProfile.name,
    major: initialProfile.major ?? "",
    goal: initialProfile.goal,
    studyLevel: initialProfile.studyLevel,
    targetExam: initialProfile.targetExam ?? ""
  });
  const [feedback, setFeedback] = useState("");

  function updateField<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function saveProfile() {
    setFeedback("");
    startTransition(async () => {
      try {
        const response = await fetch("/api/user/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form)
        });
        const result = (await response.json()) as { profile?: UserProfileData; error?: string };
        if (!response.ok || !result.profile) throw new Error(result.error || "保存失败。请稍后重试。");
        setFeedback("用户信息已保存，并将用于后续 AI 学习建议。");
        router.refresh();
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "保存失败。请稍后重试。");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm text-slate-400">
          <span>姓名</span>
          <Input value={form.name} maxLength={80} onChange={(event) => updateField("name", event.target.value)} />
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          <span>邮箱</span>
          <Input value={email} disabled />
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          <span>专业</span>
          <Input value={form.major} maxLength={120} placeholder="例如：临床医学" onChange={(event) => updateField("major", event.target.value)} />
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          <span>学习目标</span>
          <select className={selectClassName} value={form.goal} onChange={(event) => updateField("goal", event.target.value as UserGoal)}>
            <option value="exam">考试备考</option>
            <option value="clinical">临床能力</option>
            <option value="general">综合学习</option>
          </select>
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          <span>学习强度 / 阶段</span>
          <select
            className={selectClassName}
            value={form.studyLevel}
            onChange={(event) => updateField("studyLevel", event.target.value as StudyLevel)}
          >
            <option value="beginner">基础</option>
            <option value="intermediate">进阶</option>
            <option value="advanced">高阶</option>
          </select>
        </label>
        <label className="space-y-2 text-sm text-slate-400">
          <span>目标考试</span>
          <Input
            value={form.targetExam}
            maxLength={120}
            placeholder="例如：医学考研"
            onChange={(event) => updateField("targetExam", event.target.value)}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400" aria-live="polite">{feedback}</p>
        <Button type="button" onClick={saveProfile} disabled={isPending || !form.name.trim()}>
          <Save className="h-4 w-4" />
          {isPending ? "保存中" : "保存"}
        </Button>
      </div>
    </div>
  );
}
