"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  BrainCircuit,
  ClipboardList,
  FileText,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LibraryBig,
  RotateCcw,
  Settings,
  Stethoscope,
  UserRound
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const navItems = [
  { href: "/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/files", label: "资料学习", icon: FileText },
  { href: "/knowledge", label: "知识库", icon: BrainCircuit },
  { href: "/english", label: "医学英语", icon: Languages },
  { href: "/question-bank", label: "专业题库", icon: ClipboardList },
  { href: "/mistakes", label: "错题本", icon: BookOpenCheck },
  { href: "/review", label: "复习计划", icon: RotateCcw },
  { href: "/schools", label: "院校导航", icon: GraduationCap },
  { href: "/reports", label: "学习报告", icon: BarChart3 },
  { href: "/profile", label: "个人中心", icon: UserRound },
  { href: "/settings", label: "设置", icon: Settings }
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-black/20 px-4 py-5 backdrop-blur-xl md:flex md:flex-col">
        <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/16 text-primary">
            <Stethoscope className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-lg font-semibold text-slate-50">MedForge AI</span>
            <span className="block text-xs text-slate-400">医研智学 AI</span>
          </span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                href={item.href}
                key={item.href}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-md px-3 text-sm text-slate-400 transition",
                  active ? "bg-primary/14 text-primary" : "hover:bg-white/6 hover:text-slate-100"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-sm font-medium text-slate-100">V1.5 DeepSeek</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">AI Provider、题库、复习和文件学习架构已接入。</p>
        </div>
      </aside>

      <nav className="fixed bottom-0 left-0 right-0 z-30 flex gap-1 overflow-x-auto border-t border-white/10 bg-background/95 px-2 py-2 backdrop-blur-xl md:hidden">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              href={item.href}
              key={item.href}
              className={cn(
                "flex min-w-20 flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-xs text-slate-400",
                active ? "bg-primary/14 text-primary" : "hover:bg-white/6 hover:text-slate-100"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
