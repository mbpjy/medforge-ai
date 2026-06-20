import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaFile, toPrismaFileStatus } from "@/repositories/mappers";
import type { FileResource, FileStatus } from "@/types";

export interface CreateFileInput {
  userId: string;
  title: string;
  fileName: string;
  fileType: string;
  sizeLabel?: string;
  status?: FileStatus;
  summary?: string;
  chapters?: string[];
  extractedKnowledgePointIds?: string[];
}

export class FileRepository {
  async listByUser(userId: string): Promise<FileResource[]> {
    assertDatabaseConfigured();

    const files = await prisma.fileResource.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });

    return files.map(fromPrismaFile);
  }

  async create(input: CreateFileInput): Promise<FileResource> {
    assertDatabaseConfigured();

    const file = await prisma.fileResource.create({
      data: {
        userId: input.userId,
        title: input.title,
        fileName: input.fileName,
        fileType: input.fileType,
        sizeLabel: input.sizeLabel,
        status: toPrismaFileStatus(input.status ?? "completed"),
        summary: input.summary,
        chapters: input.chapters ?? [],
        extractedKnowledgePointIds: input.extractedKnowledgePointIds ?? []
      }
    });

    return fromPrismaFile(file);
  }

  async updateKnowledgePointIds(fileId: string, knowledgePointIds: string[]): Promise<FileResource> {
    assertDatabaseConfigured();

    const file = await prisma.fileResource.update({
      where: { id: fileId },
      data: { extractedKnowledgePointIds: knowledgePointIds }
    });

    return fromPrismaFile(file);
  }

  async countFiles() {
    assertDatabaseConfigured();
    return prisma.fileResource.count();
  }
}

export const fileRepository = new FileRepository();
