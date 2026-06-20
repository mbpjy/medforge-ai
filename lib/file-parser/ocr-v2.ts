export interface ImageParseV2Result {
  text: string;
  confidence: number;
  warning?: string;
}

async function fileBuffer(file: File) {
  return Buffer.from(await file.arrayBuffer());
}

function normalizeText(text: string) {
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function parseImageV2(file: File): Promise<ImageParseV2Result> {
  let worker: any = null;

  try {
    const tesseract = await import("tesseract.js");
    const createWorker = tesseract.createWorker ?? tesseract.default?.createWorker;
    if (!createWorker) throw new Error("tesseract_create_worker_unavailable");

    worker = await createWorker("eng+chi_sim", undefined, {
      errorHandler: (error: unknown) => console.error("[MedForge AI] OCR V2 worker error:", error)
    });
    const result = await worker.recognize(await fileBuffer(file));
    const text = normalizeText(result.data.text ?? "");

    return {
      text,
      confidence: Number(((result.data.confidence ?? 0) / 100).toFixed(3))
    };
  } catch (error) {
    console.error("[MedForge AI] OCR V2 fallback:", error);
    return {
      text: "",
      confidence: 0,
      warning: "ocr_v2_fallback"
    };
  } finally {
    await worker?.terminate?.().catch((error: unknown) => console.error("[MedForge AI] OCR V2 terminate fallback:", error));
  }
}
