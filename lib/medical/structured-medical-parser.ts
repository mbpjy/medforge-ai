import { semanticProcess, type EnhancedSemanticContext } from "@/lib/semantic/semantic-engine";
import type { MedicalEntity } from "@/lib/medical/medical-ner";
import type { MedicalSystem } from "@/lib/medical/causal-graph";

export interface ExtractedMedicalFact {
  text: string;
  category: "definition" | "mechanism" | "symptom" | "treatment" | "lab" | "risk" | "general";
  confidence: number;
}

export interface StructuredMedicalUnderstanding {
  rawText: string;
  semanticContext: EnhancedSemanticContext;
  facts: ExtractedMedicalFact[];
  entities: MedicalEntity[];
  systems: MedicalSystem[];
  mechanisms: string[];
  riskSignals: string[];
  treatmentSignals: string[];
  labSignals: string[];
  normalizedTerms: string[];
}

const mechanismTerms = ["because", "due to", "causes", "leads to", "increases", "activates", "decreases", "机制", "导致", "引起", "激活", "升高", "降低", "促进"];
const treatmentTerms = ["treat", "therapy", "ACE inhibitor", "ARB", "metformin", "diuretic", "治疗", "用药", "抑制剂", "二甲双胍", "利尿剂"];
const labTerms = ["GFR", "eGFR", "glucose", "TSH", "blood pressure", "BP", "creatinine", "肾小球滤过率", "血糖", "血压", "肌酐", "促甲状腺激素"];
const riskTerms = ["risk", "complication", "overload", "failure", "风险", "并发症", "负荷", "衰竭"];
const definitionTerms = ["is", "means", "defined", "called", "是指", "定义", "称为"];

function splitFacts(text: string) {
  return text
    .split(/(?<=[。！？.!?])\s+|[\r\n]+/u)
    .map((item) => item.trim())
    .filter((item) => item.length >= 4)
    .slice(0, 16);
}

function includesAny(text: string, terms: string[]) {
  const normalized = text.toLowerCase();
  return terms.some((term) => normalized.includes(term.toLowerCase()));
}

function factCategory(text: string): ExtractedMedicalFact["category"] {
  if (includesAny(text, mechanismTerms)) return "mechanism";
  if (includesAny(text, treatmentTerms)) return "treatment";
  if (includesAny(text, labTerms)) return "lab";
  if (includesAny(text, riskTerms)) return "risk";
  if (includesAny(text, definitionTerms)) return "definition";
  return "general";
}

function factConfidence(text: string, category: ExtractedMedicalFact["category"]) {
  const lengthScore = Math.min(0.18, text.length / 500);
  const categoryScore = category === "general" ? 0.52 : 0.72;
  return Number(Math.min(0.95, categoryScore + lengthScore).toFixed(2));
}

function inferSystems(context: EnhancedSemanticContext): MedicalSystem[] {
  const systems = new Set<MedicalSystem>();
  if (context.domain === "cardiology") systems.add("cardiovascular");
  if (context.domain === "endocrine") systems.add("endocrine");
  if (context.domain === "renal") systems.add("renal");

  for (const term of [...context.normalizedTerms, ...context.umlsMappedConcepts.map((concept) => concept.canonicalName)]) {
    const normalized = term.toLowerCase();
    if (["高血压", "血压", "heart", "hypertension", "blood pressure", "angiotensin"].some((item) => normalized.includes(item.toLowerCase()))) {
      systems.add("cardiovascular");
    }
    if (["糖尿病", "胰岛素", "甲状腺", "醛固酮", "diabetes", "insulin", "thyroid", "aldosterone"].some((item) => normalized.includes(item.toLowerCase()))) {
      systems.add("endocrine");
    }
    if (["肾脏", "肾素", "肾小球", "kidney", "renal", "renin", "GFR".toLowerCase()].some((item) => normalized.includes(item.toLowerCase()))) {
      systems.add("renal");
    }
  }

  return Array.from(systems.size ? systems : new Set<MedicalSystem>(["general"]));
}

function collectSignals(facts: ExtractedMedicalFact[], category: ExtractedMedicalFact["category"]) {
  return facts.filter((fact) => fact.category === category).map((fact) => fact.text).slice(0, 6);
}

export function parseStructuredMedicalText(text: string): StructuredMedicalUnderstanding {
  const semanticContext = semanticProcess({ text, source: "rag" });
  const facts = splitFacts(semanticContext.normalizedText).map((fact) => {
    const category = factCategory(fact);
    return {
      text: fact,
      category,
      confidence: factConfidence(fact, category)
    };
  });

  return {
    rawText: text,
    semanticContext,
    facts,
    entities: semanticContext.medicalEntities,
    systems: inferSystems(semanticContext),
    mechanisms: collectSignals(facts, "mechanism"),
    riskSignals: collectSignals(facts, "risk"),
    treatmentSignals: collectSignals(facts, "treatment"),
    labSignals: collectSignals(facts, "lab"),
    normalizedTerms: semanticContext.normalizedTerms
  };
}
