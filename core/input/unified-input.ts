import { getFileParserProvider, type ParsedFileResult } from "@/lib/file-parser/provider";
import type { AIMessage, Question } from "@/types";
import type { UserProfileData } from "@/lib/user-profile/types";

export type UnifiedInputKind = "pdf" | "image_ocr" | "txt" | "medical_case" | "question" | "chat" | "unknown";

export interface UnifiedMedicalInput {
  id: string;
  kind: UnifiedInputKind;
  content: string;
  rawContent: string;
  source: "file" | "text" | "messages" | "question";
  fileName?: string;
  fileType?: string;
  parsedFile?: ParsedFileResult;
  messages?: AIMessage[];
  question?: Question | string;
  userProfile?: UserProfileData;
  metadata: Record<string, unknown>;
}

export type UnifiedMedicalInputRequest =
  | string
  | {
      kind?: UnifiedInputKind;
      content?: string;
      text?: string;
      file?: File;
      parsedFile?: ParsedFileResult;
      messages?: AIMessage[];
      question?: Question | string;
      userProfile?: UserProfileData;
      metadata?: Record<string, unknown>;
    };

function createInputId(content: string) {
  let hash = 0;
  for (let index = 0; index < content.length; index += 1) {
    hash = (hash * 31 + content.charCodeAt(index)) >>> 0;
  }
  return `input_${hash.toString(36)}_${content.length}`;
}

function lastUserMessage(messages: AIMessage[]) {
  return [...messages].reverse().find((message) => message.role === "user")?.content ?? messages.map((message) => message.content).join("\n");
}

function questionToContent(question: Question | string) {
  return typeof question === "string" ? question : `${question.subject} ${question.chapter}\n${question.stem}\n${question.analysis}`;
}

function kindFromFileType(fileType?: string): UnifiedInputKind {
  if (fileType === "PDF") return "pdf";
  if (fileType === "图片 OCR") return "image_ocr";
  if (fileType === "TXT") return "txt";
  return "unknown";
}

function kindFromContent(content: string, requested?: UnifiedInputKind): UnifiedInputKind {
  if (requested && requested !== "unknown") return requested;
  if (/患者|主诉|现病史|查体|诊断|treatment|diagnosis|patient/i.test(content)) return "medical_case";
  if (/选择题|题干|正确答案|question|option/i.test(content)) return "question";
  return "chat";
}

export async function normalizeUnifiedMedicalInput(input: UnifiedMedicalInputRequest): Promise<UnifiedMedicalInput> {
  if (typeof input === "string") {
    const content = input.trim();
    return {
      id: createInputId(content),
      kind: kindFromContent(content),
      content,
      rawContent: input,
      source: "text",
      metadata: {}
    };
  }

  if (input.file) {
    const parsedFile = await getFileParserProvider().parseFile(input.file);
    const content = parsedFile.text.trim();
    return {
      id: createInputId(`${parsedFile.fileName}:${content}`),
      kind: kindFromFileType(parsedFile.fileType),
      content,
      rawContent: parsedFile.text,
      source: "file",
      fileName: parsedFile.fileName,
      fileType: parsedFile.fileType,
      parsedFile,
      metadata: input.metadata ?? {},
      userProfile: input.userProfile
    };
  }

  if (input.parsedFile) {
    const content = input.parsedFile.text.trim();
    return {
      id: createInputId(`${input.parsedFile.fileName}:${content}`),
      kind: kindFromFileType(input.parsedFile.fileType),
      content,
      rawContent: input.parsedFile.text,
      source: "file",
      fileName: input.parsedFile.fileName,
      fileType: input.parsedFile.fileType,
      parsedFile: input.parsedFile,
      metadata: input.metadata ?? {},
      userProfile: input.userProfile
    };
  }

  if (input.messages?.length) {
    const content = lastUserMessage(input.messages).trim();
    return {
      id: createInputId(content),
      kind: kindFromContent(content, input.kind),
      content,
      rawContent: input.messages.map((message) => `${message.role}: ${message.content}`).join("\n"),
      source: "messages",
      messages: input.messages,
      metadata: input.metadata ?? {},
      userProfile: input.userProfile
    };
  }

  if (input.question) {
    const content = questionToContent(input.question).trim();
    return {
      id: createInputId(content),
      kind: "question",
      content,
      rawContent: content,
      source: "question",
      question: input.question,
      metadata: input.metadata ?? {},
      userProfile: input.userProfile
    };
  }

  const content = (input.content ?? input.text ?? "").trim();
  return {
    id: createInputId(content),
    kind: kindFromContent(content, input.kind),
    content,
    rawContent: input.content ?? input.text ?? "",
    source: "text",
    metadata: input.metadata ?? {},
    userProfile: input.userProfile
  };
}
