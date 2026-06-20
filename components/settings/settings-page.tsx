import { BrainCircuit, KeyRound, ServerCog } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getAIServiceStatus, getAIStatusLabel } from "@/lib/ai/provider";

export function SettingsPage() {
  const aiStatus = getAIServiceStatus();

  return (
    <div>
      <PageHeader
        eyebrow="设置"
        title="AI 服务状态"
        description="查看当前 AI Provider、模型和 API 连接状态。DeepSeek API Key 仅从服务端环境变量读取。"
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-primary" />
                AI Provider
              </span>
            }
          />
          <p className="text-2xl font-semibold text-slate-50">{aiStatus.provider === "deepseek" ? "DeepSeek" : "Mock 模式"}</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">AI 聊天和文件分析统一通过 Provider 调用。</p>
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <ServerCog className="h-4 w-4 text-secondary" />
                当前模型
              </span>
            }
          />
          <p className="text-2xl font-semibold text-slate-50">{aiStatus.model}</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">可通过 DEEPSEEK_MODEL 环境变量调整。</p>
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-accent" />
                API 连接状态
              </span>
            }
          />
          <Badge tone={aiStatus.hasApiKey ? "green" : "amber"}>{getAIStatusLabel(aiStatus)}</Badge>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {aiStatus.hasApiKey ? "检测到 DeepSeek API Key，AI 请求将调用 DeepSeek。" : "未检测到 DeepSeek API Key，AI 请求使用本地兜底响应。"}
          </p>
        </Card>
      </div>
    </div>
  );
}
