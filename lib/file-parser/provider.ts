import { parseImageV2 } from "@/lib/file-parser/ocr-v2";
import { enhancePPTStructure, type StructuredPPT } from "@/lib/file-parser/ppt-structure-enhancer";
import { calculateQuality, type FileQualityScore } from "@/lib/file-parser/quality-score";
import { detectFileTypeV1, parseFileV1, parsePDFV1, type FileParseV1Result } from "@/lib/file-parser/v1-parser";
import { parseFileV2Safe, type FileParseV2SafeResult } from "@/lib/file-parser/v2-safe-parser";
import { buildUnderstanding, type MedicalDocument } from "@/lib/file-parser/v3-understanding";
import { enhanceMedicalDocument, type EnhancedMedicalEntity } from "@/lib/file-parser/medical-enhancer";
import type { AIAnalysisResult } from "@/types";

export interface ParsedFileResult {
  fileName: string;
  fileType: string;
  type: string;
  text: string;
  safe: boolean;
  warning?: string;
  structured?: MedicalDocument;
  medical_entities: EnhancedMedicalEntity[];
  summary: string;
  structured_knowledge: MedicalDocument;
  pptStructure?: StructuredPPT;
  qualityScore: FileQualityScore;
  needsEnhancement: boolean;
  needsDeepSeekRepair: boolean;
  chapters: string[];
  analysis: AIAnalysisResult;
  error?: "parse_failed";
}

export interface FileParserProvider {
  parseFile(file: File): Promise<ParsedFileResult>;
  extractText(file: File): Promise<string>;
  detectFileType(file: File): string;
}

interface TextParseResult {
  text: string;
  warning?: string;
  error?: "parse_failed";
}

interface UnifiedParseResult extends FileParseV2SafeResult {
  ocrConfidence?: number;
}

function normalizeText(text: string) {
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function combineWarnings(...warnings: Array<string | undefined>) {
  return Array.from(new Set(warnings.filter((warning): warning is string => Boolean(warning)))).join("|") || undefined;
}

function parseChapters(text: string, structured?: MedicalDocument) {
  if (structured?.sections.length) {
    return structured.sections.map((section) => section.title).filter(Boolean).slice(0, 6);
  }

  const headingPattern = /^(#{1,6}\s+|第[一二三四五六七八九十\d]+[章节]|[一二三四五六七八九十\d]+[、.．]\s*)/;
  const headings = text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^#{1,6}\s+/, ""))
    .filter((line) => line.length >= 2 && line.length <= 40 && headingPattern.test(line))
    .slice(0, 6);

  return headings.length ? headings : ["资料概览", "关键概念", "机制链条", "复习建议"];
}

async function fileBuffer(file: File) {
  return Buffer.from(await file.arrayBuffer());
}

function safeFallbackText(file: File, fileType: string, warning?: string) {
  return normalizeText(
    [
      "文件已进入安全解析模式。",
      `文件名：${file.name}`,
      `文件类型：${fileType}`,
      warning ? `解析警告：${warning}` : "解析警告：safe_mode",
      "未能稳定提取完整正文时，系统会基于文件元信息继续执行医学学习分析。"
    ].join("\n")
  );
}

async function parseOfficeFallback(file: File, fileType: string): Promise<FileParseV1Result | null> {
  try {
    if (fileType === "DOCX") {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: await fileBuffer(file) });
      return {
        text: normalizeText(result.value),
        type: "DOCX",
        warning: result.value ? undefined : "docx_empty_safe_mode"
      };
    }

    if (fileType === "Excel") {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(await fileBuffer(file), { type: "buffer" });
      const sheets = workbook.SheetNames.map((sheetName) => {
        const worksheet = workbook.Sheets[sheetName];
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        return `# ${sheetName}\n${csv}`;
      });

      return {
        text: normalizeText(sheets.join("\n\n")),
        type: "Excel",
        warning: sheets.length ? undefined : "excel_empty_safe_mode"
      };
    }
  } catch (error) {
    console.error(`[MedForge AI] ${fileType} office fallback:`, error);
    return {
      text: "",
      type: fileType,
      warning: `${fileType.toLowerCase()}_parse_fallback`
    };
  }

  return null;
}

async function resolveImageOCR(file: File, current: UnifiedParseResult): Promise<UnifiedParseResult> {
  if (current.type !== "图片 OCR") return current;

  const ocr = await parseImageV2(file);
  if (!ocr.text) {
    return {
      ...current,
      warning: combineWarnings(current.warning, ocr.warning, "ocr_empty_safe_mode")
    };
  }

  return {
    ...current,
    text: ocr.text,
    warning: combineWarnings(ocr.warning, ocr.confidence > 0 ? undefined : "ocr_low_confidence"),
    ocrConfidence: ocr.confidence
  };
}

async function runUnifiedParsing(file: File): Promise<UnifiedParseResult> {
  const detectedType = detectFileTypeV1(file);
  let result = await parseFileV2Safe(file);

  if (!result.text && result.warning !== "pdf_parse_fallback") {
    try {
      const v1Fallback = await parseFileV1(file);
      result = {
        text: v1Fallback.text,
        type: v1Fallback.type || detectedType,
        warning: combineWarnings(result.warning, v1Fallback.warning),
        safe: true
      };
    } catch (error) {
      console.error("[MedForge AI] V1 fallback failed inside unified parser:", error);
      result = {
        text: "",
        type: detectedType,
        warning: combineWarnings(result.warning, "v1_fallback_failed"),
        safe: true
      };
    }
  }

  if (!result.text && (detectedType === "DOCX" || detectedType === "Excel")) {
    const office = await parseOfficeFallback(file, detectedType);
    if (office) {
      result = {
        text: office.text,
        type: office.type,
        warning: combineWarnings(result.warning, office.warning),
        safe: true
      };
    }
  }

  result = await resolveImageOCR(file, result);

  if (!result.text) {
    result = {
      ...result,
      type: result.type || detectedType,
      text: safeFallbackText(file, result.type || detectedType, result.warning),
      warning: combineWarnings(result.warning, "safe_text_fallback")
    };
  }

  return result;
}

export async function parsePDF(file: File): Promise<TextParseResult> {
  const result = await parsePDFV1(file);
  return {
    text: result.text,
    warning: result.warning,
    error: result.warning ? "parse_failed" : undefined
  };
}

export async function parseImage(file: File): Promise<TextParseResult> {
  const result = await parseImageV2(file);
  return {
    text: result.text,
    warning: result.warning,
    error: result.warning ? "parse_failed" : undefined
  };
}

export async function parseFile(file: File): Promise<ParsedFileResult> {
  try {
    const parsed = await runUnifiedParsing(file);
    const enhanced = enhanceMedicalDocument(parsed.text);
    const structured = enhanced.structured_knowledge;
    const pptStructure = parsed.type === "PPTX" ? enhancePPTStructure(parsed.text) : undefined;
    const qualityScore = calculateQuality({
      text: parsed.text,
      type: parsed.type,
      warning: parsed.warning,
      structured,
      pptStructure,
      ocrConfidence: parsed.ocrConfidence
    });
    const needsEnhancement = qualityScore.needsEnhancement;
    const needsDeepSeekRepair = qualityScore.overallScore < 0.6;
    const warning = combineWarnings(parsed.warning, needsDeepSeekRepair ? "needs_deepseek_repair" : undefined);
    const chapters = parseChapters(parsed.text, structured);

    return {
      fileName: file.name,
      fileType: parsed.type,
      type: parsed.type,
      text: parsed.text,
      safe: true,
      warning,
      structured,
      medical_entities: enhanced.medical_entities,
      summary: enhanced.summary,
      structured_knowledge: enhanced.structured_knowledge,
      pptStructure,
      qualityScore,
      needsEnhancement,
      needsDeepSeekRepair,
      chapters,
      error: warning ? "parse_failed" : undefined,
      analysis: {
        title: `${parsed.type} 资料解析`,
        summary: structured.summary || parsed.text.slice(0, 180),
        keyPoints: structured.concepts.length
          ? structured.concepts.slice(0, 5).map((concept) => concept.text)
          : ["已提取文本", "等待 AI 分析", "可生成复习计划"],
        suggestions: ["发送给 DeepSeek 分析", "保存学习记忆", "关联复习任务"],
        risks: warning ? [`文件解析进入安全模式：${warning}`] : undefined
      }
    };
  } catch (error) {
    console.error("[MedForge AI] unified parseFile hard fallback:", error);
    const fileType = detectFileTypeV1(file);
    const text = safeFallbackText(file, fileType, "unified_parse_hard_fallback");
    const enhanced = enhanceMedicalDocument(text);
    const structured = enhanced.structured_knowledge;
    const pptStructure = fileType === "PPTX" ? enhancePPTStructure(text) : undefined;
    const qualityScore = calculateQuality({
      text,
      type: fileType,
      warning: "unified_parse_hard_fallback",
      structured,
      pptStructure
    });

    return {
      fileName: file.name,
      fileType,
      type: fileType,
      text,
      safe: true,
      warning: "unified_parse_hard_fallback",
      structured,
      medical_entities: enhanced.medical_entities,
      summary: enhanced.summary,
      structured_knowledge: enhanced.structured_knowledge,
      pptStructure,
      qualityScore,
      needsEnhancement: true,
      needsDeepSeekRepair: true,
      chapters: parseChapters(text, structured),
      error: "parse_failed",
      analysis: {
        title: `${fileType} 安全解析`,
        summary: structured.summary,
        keyPoints: ["安全解析模式", "文件元信息已保留", "可继续 AI 分析"],
        suggestions: ["重新上传清晰文件", "转换为 PDF/TXT 后重试", "继续基于文件名和元信息分析"],
        risks: ["未能提取完整正文。"]
      }
    };
  }
}

export class DefaultFileParserProvider implements FileParserProvider {
  detectFileType(file: File): string {
    return detectFileTypeV1(file);
  }

  async extractText(file: File): Promise<string> {
    return (await parseFile(file)).text;
  }

  async parseFile(file: File): Promise<ParsedFileResult> {
    return parseFile(file);
  }
}

export function getFileParserProvider(): FileParserProvider {
  return new DefaultFileParserProvider();
}
