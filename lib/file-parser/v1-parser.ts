import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.js";
import JSZip from "jszip";

export interface FileParseV1Result {
  text: string;
  type: string;
  warning?: string;
}

const textExtensions = ["txt", "md", "markdown", "csv"];
const imageExtensions = ["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"];

function fileExtension(file: File) {
  return file.name.split(".").pop()?.toLowerCase() ?? "";
}

export function detectFileTypeV1(file: File) {
  const ext = fileExtension(file);

  if (ext === "pdf") return "PDF";
  if (ext === "ppt" || ext === "pptx") return "PPTX";
  if (ext === "doc") return "DOC";
  if (ext === "docx") return "DOCX";
  if (ext === "xlsx" || ext === "xls") return "Excel";
  if (textExtensions.includes(ext)) return ext === "csv" ? "Excel" : "TXT";
  if (imageExtensions.includes(ext)) return "图片 OCR";

  return "未知格式";
}

function normalizeText(text: string) {
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function decodeXmlText(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripXmlTags(xml: string) {
  return normalizeText(decodeXmlText(xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")));
}

function extractSlideText(xml: string) {
  const directText = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
    .map((match) => decodeXmlText(match[1]))
    .join("\n");

  return normalizeText(directText);
}

async function fileBuffer(file: File) {
  return Buffer.from(await file.arrayBuffer());
}

function extractLegacyBinaryText(buffer: Buffer) {
  const candidates = [buffer.toString("utf8"), buffer.toString("utf16le")]
    .map((value) => value.replace(/[^\p{L}\p{N}\s，。；：、,.!?()（）%+\-]/gu, " "))
    .map((value) => normalizeText(value.replace(/\s{2,}/g, " ")))
    .filter((value) => value.length >= 20)
    .sort((left, right) => right.length - left.length);
  return candidates[0]?.slice(0, 50000) ?? "";
}

export async function parsePDFV1(file: File): Promise<FileParseV1Result> {
  let pdf: any = null;

  try {
    const arrayBuffer = await file.arrayBuffer();
    pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      disableWorker: true,
      isEvalSupported: false,
      useSystemFonts: true
    } as any).promise;

    let text = "";
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      text += `${content.items.map((item: any) => ("str" in item ? item.str : "")).filter(Boolean).join(" ")}\n`;
      page.cleanup();
    }

    return {
      text: normalizeText(text),
      type: "PDF"
    };
  } catch (error) {
    console.error("[MedForge AI] PDF V1 parser fallback:", error);
    return {
      text: "",
      type: "PDF",
      warning: "pdf_parse_fallback"
    };
  } finally {
    await pdf?.destroy?.();
  }
}

export async function parsePPTV1(file: File): Promise<FileParseV1Result> {
  let extractedPartialText = "";

  try {
    const zip = await JSZip.loadAsync(await fileBuffer(file));
    const slideNames = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));

    const slideText = normalizeText(
      (
        await Promise.all(
          slideNames.map(async (name) => {
            const xml = await zip.files[name].async("text");
            return extractSlideText(xml);
          })
        )
      ).join("\n\n")
    );
    extractedPartialText = slideText;

    if (slideText) {
      return {
        text: slideText,
        type: "PPTX"
      };
    }

    const xmlNames = Object.keys(zip.files)
      .filter((name) => /\.xml$/i.test(name))
      .slice(0, 100);
    const xmlScanText = normalizeText(
      (
        await Promise.all(
          xmlNames.map(async (name) => {
            const xml = await zip.files[name].async("text");
            return stripXmlTags(xml);
          })
        )
      ).join("\n\n")
    ).slice(0, 50000);
    extractedPartialText = xmlScanText || extractedPartialText;

    if (xmlScanText) {
      return {
        text: xmlScanText,
        type: "PPTX",
        warning: "ppt_xml_scan_safe_mode"
      };
    }
  } catch (error) {
    console.error("[MedForge AI] PPT V1 parser partial safe mode:", error);
  }

  try {
    extractedPartialText = extractedPartialText || extractLegacyBinaryText(await fileBuffer(file));
  } catch (error) {
    console.error("[MedForge AI] PPT legacy binary fallback failed:", error);
  }

  return {
    text: extractedPartialText || "",
    type: "PPTX",
    warning: "ppt_partial_safe_mode"
  };
}

export async function parseDOCV1(file: File): Promise<FileParseV1Result> {
  try {
    const text = extractLegacyBinaryText(await fileBuffer(file));
    return {
      text,
      type: "DOC",
      warning: text ? "doc_binary_text_fallback" : "doc_parse_fallback"
    };
  } catch (error) {
    console.error("[MedForge AI] DOC legacy parser fallback:", error);
    return { text: "", type: "DOC", warning: "doc_parse_fallback" };
  }
}

export async function parseImageRawV1(file: File): Promise<FileParseV1Result> {
  try {
    const buffer = await fileBuffer(file);
    return {
      text: "",
      type: "图片 OCR",
      warning: buffer.length ? "image_raw_buffer_fallback" : "image_empty_buffer"
    };
  } catch (error) {
    console.error("[MedForge AI] Image raw V1 fallback:", error);
    return {
      text: "",
      type: "图片 OCR",
      warning: "image_raw_buffer_fallback"
    };
  }
}

export async function parseTextV1(file: File): Promise<FileParseV1Result> {
  try {
    return {
      text: normalizeText(await file.text()),
      type: detectFileTypeV1(file)
    };
  } catch (error) {
    console.error("[MedForge AI] Text V1 parser fallback:", error);
    return {
      text: "",
      type: detectFileTypeV1(file),
      warning: "text_parse_fallback"
    };
  }
}

export async function parseFileV1(file: File): Promise<FileParseV1Result> {
  const type = detectFileTypeV1(file);

  if (type === "PDF") return parsePDFV1(file);
  if (type === "PPTX") return parsePPTV1(file);
  if (type === "DOC") return parseDOCV1(file);
  if (type === "图片 OCR") return parseImageRawV1(file);
  if (type === "TXT" || fileExtension(file) === "csv") return parseTextV1(file);

  return {
    text: "",
    type,
    warning: "unsupported_v1_safe_mode"
  };
}
