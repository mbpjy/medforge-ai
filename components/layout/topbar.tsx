import { Bell, BrainCircuit, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getAIServiceStatus, getAIStatusLabel } from "@/lib/ai/provider";

export function Topbar() {
  const aiStatus = getAIServiceStatus();

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-background/82 px-4 py-3 backdrop-blur-xl lg:px-6">
      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input className="pl-9" placeholder="搜索知识点、资料、错题、院校" />
        </div>
        <div className="hidden items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-xs text-primary sm:flex">
          <BrainCircuit className="h-4 w-4" />
          AI 服务状态 · {getAIStatusLabel(aiStatus)}
        </div>
        <button className="focus-ring flex h-10 w-10 items-center justify-center rounded-md bg-white/6 text-slate-300 hover:bg-white/10">
          <Bell className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
