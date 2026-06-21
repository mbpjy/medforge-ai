import { NextResponse } from "next/server";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaSchool } from "@/repositories/mappers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    assertDatabaseConfigured();
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("query") ?? searchParams.get("q") ?? "").trim();
    const name = (searchParams.get("name") ?? "").trim();
    const region = (searchParams.get("region") ?? "").trim();
    const schools = await prisma.school.findMany({
      where: {
        AND: [
          query
            ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { region: { contains: query, mode: "insensitive" } }] }
            : {},
          name ? { name: { contains: name, mode: "insensitive" } } : {},
          region ? { region: { contains: region, mode: "insensitive" } } : {}
        ]
      },
      orderBy: [{ region: "asc" }, { name: "asc" }]
    });
    const profiles = schools.length
      ? await prisma.schoolAdmissionProfile.findMany({ where: { schoolId: { in: schools.map((school) => school.id) } } })
      : [];
    const profileBySchoolId = new Map(profiles.map((profile) => [profile.schoolId, profile]));

    return NextResponse.json(
      schools.map((school) => {
        const profile = profileBySchoolId.get(school.id);
        return {
          ...fromPrismaSchool(school),
          admissionScore: profile?.admissionScore ?? undefined,
          ranking: profile?.ranking ?? undefined,
          scoreYear: profile?.scoreYear ?? undefined
        };
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "院校数据读取失败。";
    console.error("[MedForge AI] schools API failed:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
