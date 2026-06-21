"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, GitCompareArrows, Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { School, UserSchoolTarget } from "@/types";

const linkFields = [
  ["officialUrl", "官网入口"],
  ["graduateUrl", "研究生院入口"],
  ["admissionGuideUrl", "招生简章入口"],
  ["majorCatalogUrl", "专业目录入口"],
  ["cutoffUrl", "复试线入口"],
  ["admissionListUrl", "录取名单入口"],
  ["transferNoticeUrl", "调剂公告入口"],
  ["tutorInfoUrl", "导师信息入口"]
] as const;

export function SchoolsPage({
  targets = []
}: {
  targets?: UserSchoolTarget[];
}) {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState("全部");
  const [specialty, setSpecialty] = useState("全部");
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadSchools() {
      try {
        const response = await fetch("/api/schools", {
          signal: controller.signal,
          cache: "no-store"
        });
        const result = (await response.json()) as School[] | { error?: string };
        if (!response.ok || !Array.isArray(result)) {
          throw new Error(Array.isArray(result) ? "院校数据读取失败。" : result.error || "院校数据读取失败。");
        }
        setSchools(result);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          console.error("[MedForge AI] schools fetch failed:", error);
          setSchools([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSchools();
    return () => controller.abort();
  }, []);

  const regions = Array.from(new Set(schools.map((school) => school.region)));
  const specialties = Array.from(new Set(schools.flatMap((school) => school.specialties)));
  const filtered = useMemo(
    () =>
      schools.filter((school) => {
        const regionMatch = region === "全部" || school.region === region;
        const specialtyMatch = specialty === "全部" || school.specialties.includes(specialty);
        const keywordMatch = !keyword || school.name.includes(keyword) || school.region.includes(keyword) || school.tags.some((tag) => tag.includes(keyword));
        return regionMatch && specialtyMatch && keywordMatch;
      }),
    [keyword, region, schools, specialty]
  );

  return (
    <div>
      <PageHeader
        eyebrow="医学考研院校导航"
        title="可维护的院校信息入口"
        description="分数线、政策、招生简章具有时效性，V1 只维护入口与更新时间，不写死不可维护的历史结论。"
      />

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索院校、标签" />
          <select value={region} onChange={(event) => setRegion(event.target.value)} className="h-10 rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
            <option>全部</option>
            {regions.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={specialty} onChange={(event) => setSpecialty(event.target.value)} className="h-10 rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
            <option>全部</option>
            {specialties.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {loading ? <p className="text-sm text-slate-400">院校数据加载中...</p> : null}
        {!loading && schools.length === 0 ? (
          <p className="text-sm text-slate-400">暂无院校数据，请稍后刷新</p>
        ) : null}
        {filtered.map((school) => {
          const target = targets.find((item) => item.schoolId === school.id);
          return (
            <Card key={school.id}>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm text-primary">{school.region}</p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-50">{school.name}</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {school.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
                    {target ? <Badge tone="amber">{target.priority}</Badge> : null}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" title="收藏">
                    <Heart className="h-4 w-4" />
                  </Button>
                  <Button variant="secondary" title="对比">
                    <GitCompareArrows className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm text-slate-400">专业方向：{school.specialties.join("、")}</p>
                <p className="mt-2 text-sm text-slate-500">信息更新时间：{new Date(school.infoUpdatedAt).toLocaleDateString("zh-CN")}</p>
                {target ? <p className="mt-2 text-sm text-slate-400">目标备注：{target.targetMajor} · {target.note}</p> : null}
              </div>

              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {linkFields.map(([field, label]) => (
                  <a
                    key={field}
                    href={school[field]}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 hover:border-primary/35 hover:text-primary"
                  >
                    {label}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
