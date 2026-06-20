import { extractMedicalEntities, type MedicalEntity } from "@/lib/medical/medical-ner";
import { mapMedicalConcepts, normalizeMedicalTerms, type UMLSConcept } from "@/lib/medical/umls-mapper";

export type MedicalDomain = "cardiology" | "endocrine" | "renal" | "general";

export interface MedicalContext {
  rawText: string;
  normalizedTerms: string[];
  medicalEntities: MedicalEntity[];
  umlsMappedConcepts: UMLSConcept[];
  domain: MedicalDomain;
  domainConfidence: number;
}

const domainSignals: Record<Exclude<MedicalDomain, "general">, string[]> = {
  cardiology: ["高血压", "血压", "心脏", "心肌梗死", "心力衰竭", "血管紧张素II", "肾素-血管紧张素-醛固酮系统", "artery"],
  endocrine: ["糖尿病", "胰岛素", "胰腺", "甲状腺功能亢进", "甲状腺功能减退", "促甲状腺激素", "醛固酮", "肾上腺"],
  renal: ["肾脏", "慢性肾病", "肾小球滤过率", "肾单位", "肾小球", "水肿"]
};

function scoreDomain(rawText: string, normalizedTerms: string[], concepts: UMLSConcept[], domain: Exclude<MedicalDomain, "general">) {
  const haystack = `${rawText}\n${normalizedTerms.join("\n")}\n${concepts.map((concept) => concept.canonicalName).join("\n")}`.toLowerCase();
  const signalScore = domainSignals[domain].filter((signal) => haystack.includes(signal.toLowerCase())).length;
  const conceptScore = concepts.filter((concept) => domainSignals[domain].includes(concept.normalizedTerm)).length;

  return signalScore + conceptScore * 2;
}

export function inferMedicalDomain(rawText: string, normalizedTerms: string[], concepts: UMLSConcept[]): Pick<MedicalContext, "domain" | "domainConfidence"> {
  const scores = (Object.keys(domainSignals) as Array<Exclude<MedicalDomain, "general">>)
    .map((domain) => ({ domain, score: scoreDomain(rawText, normalizedTerms, concepts, domain) }))
    .sort((a, b) => b.score - a.score);

  const best = scores[0];
  if (!best || best.score <= 0) return { domain: "general", domainConfidence: 0.2 };

  const total = scores.reduce((sum, item) => sum + item.score, 0);
  return {
    domain: best.domain,
    domainConfidence: Number((best.score / Math.max(1, total)).toFixed(2))
  };
}

export function enrichMedicalContext(rawText: string): MedicalContext {
  const text = rawText.trim();
  const medicalEntities = extractMedicalEntities(text);
  const umlsMappedConcepts = mapMedicalConcepts(text);
  const normalizedTerms = normalizeMedicalTerms([
    text,
    ...medicalEntities.map((entity) => entity.text),
    ...umlsMappedConcepts.flatMap((concept) => [concept.normalizedTerm, concept.canonicalName])
  ]);
  const domainResult = inferMedicalDomain(text, normalizedTerms, umlsMappedConcepts);

  return {
    rawText: text,
    normalizedTerms,
    medicalEntities,
    umlsMappedConcepts,
    domain: domainResult.domain,
    domainConfidence: domainResult.domainConfidence
  };
}
