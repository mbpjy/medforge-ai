import { extractMedicalEntities, type MedicalEntityType } from "@/lib/medical/medical-ner";
import { buildUnderstanding, type MedicalDocument } from "@/lib/file-parser/v3-understanding";

export type EnhancedMedicalEntityType = MedicalEntityType | "symptom" | "mechanism";

export interface EnhancedMedicalEntity {
  text: string;
  type: EnhancedMedicalEntityType;
  confidence: number;
}

export interface MedicalEnhancementResult {
  medical_entities: EnhancedMedicalEntity[];
  summary: string;
  structured_knowledge: MedicalDocument;
}

const symptomTerms = ["发热", "胸痛", "咳嗽", "呼吸困难", "头痛", "水肿", "恶心", "呕吐", "腹痛", "乏力"];
const mechanismTerms = ["炎症反应", "免疫反应", "血管收缩", "血管扩张", "胰岛素抵抗", "氧化应激", "细胞凋亡", "RAAS激活"];

function supplementalEntities(text: string): EnhancedMedicalEntity[] {
  return [
    ...symptomTerms.filter((term) => text.includes(term)).map((term) => ({ text: term, type: "symptom" as const, confidence: 0.86 })),
    ...mechanismTerms.filter((term) => text.replace(/\s+/g, "").includes(term.replace(/\s+/g, ""))).map((term) => ({ text: term, type: "mechanism" as const, confidence: 0.84 }))
  ];
}

export function enhanceMedicalDocument(text: string): MedicalEnhancementResult {
  const structured = buildUnderstanding(text);
  const medicalEntities: EnhancedMedicalEntity[] = [
    ...extractMedicalEntities(text),
    ...supplementalEntities(text)
  ];
  const seen = new Set<string>();

  return {
    medical_entities: medicalEntities.filter((entity) => {
      const key = `${entity.type}:${entity.text.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
    summary: structured.summary,
    structured_knowledge: structured
  };
}
