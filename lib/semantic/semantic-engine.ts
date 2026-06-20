import { enrichMedicalContext, type MedicalContext, type MedicalDomain } from "@/lib/medical/context-enricher";
import { extractMedicalEntities, type MedicalEntity } from "@/lib/medical/medical-ner";
import { mapMedicalConcepts, normalizeMedicalTerms, type UMLSConcept } from "@/lib/medical/umls-mapper";

export interface SemanticProcessInput {
  text: string;
  source?: "ocr" | "file" | "chat" | "rag" | "unknown";
}

export interface EnhancedSemanticContext {
  rawText: string;
  normalizedText: string;
  source: SemanticProcessInput["source"];
  tokens: string[];
  normalizedTerms: string[];
  medicalEntities: MedicalEntity[];
  umlsMappedConcepts: UMLSConcept[];
  domain: MedicalDomain;
  domainConfidence: number;
  medicalContext: MedicalContext;
  ragHints: string[];
}

function normalizeText(text: string) {
  return text.replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
}

function tokenize(text: string) {
  const latinTokens = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
  const chineseTokens = Array.from(text.matchAll(/[\u4e00-\u9fa5]{2,8}/g)).map((match) => match[0]);

  return Array.from(new Set([...latinTokens, ...chineseTokens])).slice(0, 120);
}

function buildRAGHints(context: MedicalContext) {
  const hints = [
    context.domain !== "general" ? `医学领域倾向：${context.domain}（confidence=${context.domainConfidence}）` : "医学领域倾向：general",
    context.normalizedTerms.length ? `标准化术语：${context.normalizedTerms.slice(0, 12).join("、")}` : "",
    context.medicalEntities.length
      ? `医学实体：${context.medicalEntities
          .slice(0, 12)
          .map((entity) => `${entity.text}/${entity.type}/${entity.confidence}`)
          .join("；")}`
      : "",
    context.umlsMappedConcepts.length
      ? `UMLS模拟映射：${context.umlsMappedConcepts
          .slice(0, 12)
          .map((concept) => `${concept.sourceTerm}->${concept.normalizedTerm}`)
          .join("；")}`
      : ""
  ];

  return hints.filter(Boolean);
}

export function semanticProcess(input: string | SemanticProcessInput): EnhancedSemanticContext {
  const rawText = typeof input === "string" ? input : input.text;
  const source = typeof input === "string" ? "unknown" : input.source ?? "unknown";
  const normalizedText = normalizeText(rawText);

  const umlsMappedConcepts = mapMedicalConcepts(normalizedText);
  const medicalEntities = extractMedicalEntities(normalizedText);
  const normalizedTerms = normalizeMedicalTerms([
    normalizedText,
    ...medicalEntities.map((entity) => entity.text),
    ...umlsMappedConcepts.map((concept) => concept.normalizedTerm)
  ]);
  const medicalContext = enrichMedicalContext(normalizedText);

  return {
    rawText,
    normalizedText,
    source,
    tokens: tokenize(normalizedText),
    normalizedTerms,
    medicalEntities,
    umlsMappedConcepts,
    domain: medicalContext.domain,
    domainConfidence: medicalContext.domainConfidence,
    medicalContext,
    ragHints: buildRAGHints(medicalContext)
  };
}
