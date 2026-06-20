"use client";

import { useEffect, useState } from "react";
import { Bot, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AIMessage } from "@/types";

type AIStatus = {
  provider: "deepseek" | "mock";
  model: string;
  hasApiKey: boolean;
  status: "connected" | "mock" | "error";
  error?: { message: string };
};

const starterMessages: AIMessage[] = [
  { role: "assistant", content: "今天优先处理炎症反应和高血压风险分层。" },
  { role: "assistant", content: "可以直接问我资料理解、错因定位和复习路径。" }
];

function statusLabel(status: AIStatus) {
  if (status.status === "connected" && status.hasApiKey) return "DeepSeek 已连接";
  if (status.status === "error") return "AI 服务异常";
  return "当前运行于 Mock 模式";
}

export function AssistantPanel() {
  const [messages, setMessages] = useState<AIMessage[]>(starterMessages);
  const [value, setValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState<AIStatus | null>(null);

  useEffect(() => {
    let mounted = true;

    fetch("/api/ai/status")
      .then((response) => response.json())
      .then((data: AIStatus) => {
        if (mounted) setStatus(data);
      })
      .catch(() => {
        if (mounted) setStatus(null);
      });

    return () => {
      mounted = false;
    };
  }, []);

  async function sendMessage() {
    const content = value.trim();
    if (!content || isSending) return;

    const nextMessages: AIMessage[] = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setValue("");
    setIsSending(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages })
      });
      const data = (await response.json()) as { message?: string; status?: AIStatus };

      if (data.status) setStatus(data.status);
      setMessages((current) => [...current, { role: "assistant", content: data.message || "AI 服务暂不可用，请稍后重试" }]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", content: "AI 服务暂不可用，请稍后重试" }]);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <aside className="hidden w-80 shrink-0 border-l border-white/10 bg-black/18 p-4 xl:block">
      <Card className="sticky top-20">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              AI 学习助手
            </span>
          }
          subtitle="阶段建议、错因定位、资料问答"
          action={status ? <Badge tone={status.status === "connected" ? "green" : "amber"}>{statusLabel(status)}</Badge> : null}
        />
        <div className="space-y-3">
          {messages.slice(-5).map((message, index) => (
            <div
              key={`${message.role}-${message.content}-${index}`}
              className={`rounded-md p-3 text-sm leading-6 ${
                message.role === "user" ? "bg-primary/10 text-slate-100" : "bg-white/6 text-slate-300"
              }`}
            >
              {message.content}
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") sendMessage();
            }}
            placeholder="问一个医学学习问题"
          />
          <Button className="w-10 px-0" onClick={sendMessage} disabled={isSending} title="发送">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </aside>
  );
}
