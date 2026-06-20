import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";

export const runtime = "nodejs";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      users: 0,
      files: 0,
      knowledgePoints: 0,
      reviewTasks: 0,
      status: "error",
      error: "DATABASE_URL 未配置，无法连接 PostgreSQL。"
    });
  }

  try {
    const [users, files, knowledgePoints, reviewTasks] = await Promise.all([
      userRepository.countUsers(),
      fileRepository.countFiles(),
      knowledgeRepository.countKnowledgePoints(),
      reviewRepository.countReviewTasks()
    ]);

    return NextResponse.json({
      users,
      files,
      knowledgePoints,
      reviewTasks,
      status: "connected"
    });
  } catch (error) {
    return NextResponse.json({
      users: 0,
      files: 0,
      knowledgePoints: 0,
      reviewTasks: 0,
      status: "error",
      error: error instanceof Error ? error.message : "数据库连接失败"
    });
  }
}
