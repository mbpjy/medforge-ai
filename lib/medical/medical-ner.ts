import { getMedicalConceptLexicon, type MedicalConceptType } from "@/lib/medical/umls-mapper";

export type MedicalEntityType = "disease" | "drug" | "anatomy" | "hormone";

export interface MedicalEntity {
  text: string;
  type: MedicalEntityType;
  confidence: number;
}

const entityTypes = new Set<MedicalConceptType>(["disease", "drug", "anatomy", "hormone"]);

const extraEntityLexicon: Array<{ text: string; type: MedicalEntityType; confidence: number }> = [
  { text: "calcium channel blocker", type: "drug", confidence: 0.88 },
  { text: "beta blocker", type: "drug", confidence: 0.88 },
  { text: "硝苯地平", type: "drug", confidence: 0.9 },
  { text: "美托洛尔", type: "drug", confidence: 0.9 },
  { text: "thyroid", type: "anatomy", confidence: 0.86 },
  { text: "甲状腺", type: "anatomy", confidence: 0.9 },
  { text: "artery", type: "anatomy", confidence: 0.84 },
  { text: "动脉", type: "anatomy", confidence: 0.88 },
  { text: "vasopressin", type: "hormone", confidence: 0.86 },
  { text: "抗利尿激素", type: "hormone", confidence: 0.9 },
  { text: "cortisol", type: "hormone", confidence: 0.86 },
  { text: "皮质醇", type: "hormone", confidence: 0.9 }
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isAsciiTerm(value: string) {
  return /^[\x00-\x7F]+$/.test(value);
}

function findOccurrences(text: string, term: string) {
  if (isAsciiTerm(term)) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])(${escapeRegExp(term)})([^a-zA-Z0-9]|$)`, "gi");
    return Array.from(text.matchAll(pattern)).map((match) => match[2]);
  }

  return text.includes(term) ? [term] : [];
}

function entityKey(entity: MedicalEntity) {
  return `${entity.type}:${entity.text.toLowerCase()}`;
}

function confidenceForTerm(term: string, baseConfidence: number) {
  if (term.length <= 3 && /^[A-Z0-9]+$/.test(term)) return Math.min(baseConfidence, 0.82);
  return baseConfidence;
}

export function extractMedicalEntities(text: string): MedicalEntity[] {
  const entities = new Map<string, MedicalEntity>();

  for (const concept of getMedicalConceptLexicon()) {
    if (!entityTypes.has(concept.semanticType)) continue;

    for (const synonym of concept.synonyms) {
      for (const occurrence of findOccurrences(text, synonym)) {
        const entity: MedicalEntity = {
          text: occurrence,
          type: concept.semanticType as MedicalEntityType,
          confidence: confidenceForTerm(occurrence, 0.9)
        };
        entities.set(entityKey(entity), entity);
      }
    }
  }

  for (const extra of extraEntityLexicon) {
    for (const occurrence of findOccurrences(text, extra.text)) {
      const entity = {
        text: occurrence,
        type: extra.type,
        confidence: confidenceForTerm(occurrence, extra.confidence)
      };
      entities.set(entityKey(entity), entity);
    }
  }

  return Array.from(entities.values()).sort((a, b) => b.confidence - a.confidence || a.text.localeCompare(b.text));
}
