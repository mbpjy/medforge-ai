import { Database, Download, KeyRound, UserRound, WalletCards } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { ProfileForm } from "@/components/profile/profile-form";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAIServiceStatus, getAIStatusLabel } from "@/lib/ai/provider";
import type { UserProfileData } from "@/lib/user-profile/types";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { schoolRepository } from "@/repositories/SchoolRepository";
import { userRepository } from "@/repositories/UserRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import type { School, User, UserSchoolTarget } from "@/types";

const fallbackUser: User = {
  id: "",
  name: "未登录用户",
  email: "",
  role: "student",
  targetExam: "",
  currentStage: "",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString()
};

const fallbackProfile: UserProfileData = {
  userId: "",
  name: fallbackUser.name,
  goal: "exam",
  studyLevel: "beginner",
  targetExam: fallbackUser.targetExam,
  updatedAt: new Date(0).toISOString()
};

export async function ProfilePage() {
  const aiStatus = getAIServiceStatus();
  let user = fallbackUser;
  let profile = fallbackProfile;
  let stats = {
    fileCount: 0,
    knowledgePointCount: 0,
    reviewTaskCount: 0,
    masteryRate: 0
  };
  let targetSchools: Array<UserSchoolTarget & { school?: School }> = [];

  try {
    const authUser = await getCurrentUser();
    if (!authUser) throw new Error("当前未登录。");
    const storedUser = await userRepository.getById(authUser.id);
    if (!storedUser) throw new Error("当前登录用户不存在。");
    user = storedUser;
    const [files, knowledgePoints, reviewTasks, schools, targets, storedProfile] = await Promise.all([
      fileRepository.listByUser(user.id),
      knowledgeRepository.listByUser(user.id),
      reviewRepository.listByUser(user.id),
      schoolRepository.listSchools(),
      schoolRepository.listTargetsByUser(user.id),
      userProfileRepository.getOrCreateForUser(user.id)
    ]);
    profile = storedProfile;
    stats = {
      fileCount: files.length,
      knowledgePointCount: knowledgePoints.length,
      reviewTaskCount: reviewTasks.length,
      masteryRate: Math.round((knowledgePoints.filter((item) => item.masteryLevel === "mastered").length / Math.max(1, knowledgePoints.length)) * 100)
    };
    targetSchools = targets.map((target) => ({
      ...target,
      school: schools.find((school) => school.id === target.schoolId)
    }));
  } catch (error) {
    console.error("[MedForge AI] profile database stats failed:", error);
  }

  return (
    <div>
      <PageHeader
        eyebrow="个人中心"
        title="学习目标、配置状态与数据资产"
        description="多用户数据结构已预留 userId、role、createdAt、updatedAt，后续可扩展会员、机构端和数据导出。"
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><UserRound className="h-4 w-4 text-primary" />用户信息</span>} />
            <ProfileForm initialProfile={profile} email={user.email} />
          </Card>

          <Card>
            <CardHeader title="目标院校" />
            <div className="grid gap-3 md:grid-cols-2">
              {targetSchools.map((target) => (
                <div key={target.id} className="rounded-md border border-white/10 bg-white/5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-50">{target.school?.name}</p>
                      <p className="mt-1 text-sm text-slate-400">{target.targetMajor}</p>
                    </div>
                    <Badge tone="amber">{target.priority}</Badge>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-400">{target.note}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" />API 配置状态</span>} />
            <Badge tone={aiStatus.hasApiKey ? "green" : "amber"}>
              {getAIStatusLabel(aiStatus)}
            </Badge>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              DeepSeek Key 仅从 .env.local 读取，不在前端硬编码。当前模型：{aiStatus.model}。
            </p>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Database className="h-4 w-4 text-secondary" />数据统计</span>} />
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex justify-between text-sm text-slate-300">
                  <span>知识掌握</span>
                  <span>{stats.masteryRate}%</span>
                </div>
                <Progress value={stats.masteryRate} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-md bg-white/5 p-3">
                  <p className="text-xl font-semibold text-slate-50">{stats.fileCount}</p>
                  <p className="text-xs text-slate-400">文件数量</p>
                </div>
                <div className="rounded-md bg-white/5 p-3">
                  <p className="text-xl font-semibold text-slate-50">{stats.knowledgePointCount}</p>
                  <p className="text-xs text-slate-400">知识点</p>
                </div>
                <div className="rounded-md bg-white/5 p-3">
                  <p className="text-xl font-semibold text-slate-50">{stats.reviewTaskCount}</p>
                  <p className="text-xs text-slate-400">复习任务</p>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><WalletCards className="h-4 w-4 text-accent" />会员系统占位</span>} />
            <p className="text-sm leading-6 text-slate-400">后续可扩展套餐、用量、机构席位、班级系统和教师端。</p>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Download className="h-4 w-4 text-primary" />数据导出占位</span>} />
            <Button variant="secondary" className="w-full">
              导出学习数据
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
