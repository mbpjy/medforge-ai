import { NextResponse } from "next/server";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaSchool } from "@/repositories/mappers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    assertDatabaseConfigured();
    const schools = await prisma.school.findMany({
      orderBy: [{ region: "asc" }, { name: "asc" }]
    });

    return NextResponse.json(schools.map(fromPrismaSchool));
  } catch (error) {
    const message = error instanceof Error ? error.message : "院校数据读取失败。";
    console.error("[MedForge AI] schools API failed:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
