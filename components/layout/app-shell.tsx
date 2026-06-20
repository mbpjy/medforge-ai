import type { ReactNode } from "react";
import { AssistantPanel } from "@/components/ai-chat/assistant-panel";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-med-radial">
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main className="flex-1 px-4 pb-24 pt-6 md:pb-6 lg:px-6">{children}</main>
        </div>
        <AssistantPanel />
      </div>
    </div>
  );
}
