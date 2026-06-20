import { parseFileV1, type FileParseV1Result } from "@/lib/file-parser/v1-parser";

export interface FileParseV2SafeResult extends FileParseV1Result {
  safe: true;
}

export async function parseFileV2Safe(file: File): Promise<FileParseV2SafeResult> {
  try {
    const result = await parseFileV1(file);
    return {
      text: result.text ?? "",
      type: result.type,
      warning: result.warning,
      safe: true
    };
  } catch (error) {
    console.error("[MedForge AI] V2 safe parser fallback:", error);
    return {
      text: "",
      type: "未知格式",
      warning: "v2_safe_fallback",
      safe: true
    };
  }
}
