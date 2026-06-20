import { extractMedicalEntities } from "@/lib/medical/medical-ner";
import { findCausalChains } from "@/lib/medical/causal-graph";
import { mapMedicalConcepts } from "@/lib/medical/umls-mapper";

export interface MedicalDocumentConcept {
  text: string;
  type: string;
  confidence: number;
}

export interface MedicalDocumentSection {
  title: string;
  text: string;
}

export interface MedicalDocumentRelation {
  source: string;
  target: string;
  relation: "causes" | "associated_with" | "treats" | "mentions";
}

export interface MedicalKnowledgeGraph {
  concepts: MedicalDocumentConcept[];
  causalChains: string[][];
  mechanisms: string[];
  clinicalImplication: string[];
}

export interface MedicalSemanticEnrichment {
  causalChainEnhanced: boolean;
  pathologyPathways: string[];
  logicConnections: MedicalDocumentRelation[];
  knowledgeGraph: MedicalKnowledgeGraph;
}

export interface MedicalDocument {
  summary: string;
  concepts: MedicalDocumentConcept[];
  sections: MedicalDocumentSection[];
  relations: MedicalDocumentRelation[];
  knowledgeGraph: MedicalKnowledgeGraph;
  semanticEnrichment: MedicalSemanticEnrichment;
}

function normalizeText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function splitSections(text: string): MedicalDocumentSection[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const sections: MedicalDocumentSection[] = [];
  let currentTitle = "资料概览";
  let currentText: string[] = [];

  for (const line of lines) {
    const looksLikeHeading = line.length <= 48 && /^(#{1,6}\s+|第[一二三四五六七八九十\d]+[章节]|[一二三四五六七八九十\d]+[、.．]\s*)/.test(line);
    if (looksLikeHeading && currentText.length) {
      sections.push({ title: currentTitle.replace(/^#{1,6}\s+/, ""), text: currentText.join("\n") });
      currentTitle = line.replace(/^#{1,6}\s+/, "");
      currentText = [];
    } else if (looksLikeHeading) {
      currentTitle = line.replace(/^#{1,6}\s+/, "");
    } else {
      currentText.push(line);
    }
  }

  if (currentText.length) {
    sections.push({ title: currentTitle, text: currentText.join("\n") });
  }

  return sections.slice(0, 12);
}

function relationFromSentence(sentence: string): MedicalDocumentRelation[] {
  const concepts = mapMedicalConcepts(sentence).map((concept) => concept.normalizedTerm);
  if (concepts.length < 2) return [];

  const relation = /导致|引起|causes|lead[s]? to|because/i.test(sentence)
    ? "causes"
    : /治疗|treat|therapy|用药/i.test(sentence)
      ? "treats"
      : /相关|伴随|associated/i.test(sentence)
        ? "associated_with"
        : "mentions";

  return concepts.slice(0, 4).flatMap((source, index) =>
    concepts.slice(index + 1, index + 3).map((target) => ({
      source,
      target,
      relation
    }))
  );
}

function inferMechanisms(text: string, relations: MedicalDocumentRelation[]) {
  const mechanisms = new Set<string>();
  if (/RAAS|肾素|血管紧张素|醛固酮/i.test(text)) mechanisms.add("RAAS 激活可通过血管紧张素 II 和醛固酮影响血压、容量负荷与肾脏调节。");
  if (/胰岛素|糖尿病|高血糖|insulin|diabetes/i.test(text)) mechanisms.add("胰岛素抵抗或分泌不足可导致葡萄糖利用障碍和持续高血糖。");
  if (/炎症|感染|fever|发热/i.test(text)) mechanisms.add("炎症介质释放可引起发热、局部反应和系统性症状。");
  if (/肾小球|GFR|肾功能|水肿/i.test(text)) mechanisms.add("肾小球滤过或水钠排泄异常可导致容量负荷和水肿相关表现。");

  relations
    .filter((relation) => relation.relation === "causes")
    .forEach((relation) => mechanisms.add(`${relation.source} 可能通过病理生理链条影响 ${relation.target}。`));

  return Array.from(mechanisms).slice(0, 10);
}

function inferClinicalImplication(text: string, concepts: MedicalDocumentConcept[], mechanisms: string[]) {
  const implications = new Set<string>();
  if (concepts.some((concept) => concept.text.includes("高血压"))) implications.add("学习时应区分外周阻力、血容量和 RAAS 在血压升高中的作用。");
  if (concepts.some((concept) => concept.text.includes("糖尿病"))) implications.add("学习时应连接血糖异常、胰岛素作用和慢性并发症风险。");
  if (/胸痛|呼吸困难|意识|stroke|心梗/i.test(text)) implications.add("涉及高危症状时需强调线下急诊评估和安全边界。");
  if (!implications.size && mechanisms.length) implications.add("可将机制链条转化为问答题、病例题或复习卡片。");
  if (!implications.size) implications.add("当前文本可作为医学学习资料整理，建议补充来源、章节和上下游机制。");

  return Array.from(implications).slice(0, 8);
}

function buildKnowledgeGraph(text: string, concepts: MedicalDocumentConcept[], relations: MedicalDocumentRelation[]): MedicalKnowledgeGraph {
  const causalChains = findCausalChains(text)
    .map((chain) => chain.labels)
    .slice(0, 8);
  const mechanisms = inferMechanisms(text, relations);

  return {
    concepts: concepts.slice(0, 40),
    causalChains,
    mechanisms,
    clinicalImplication: inferClinicalImplication(text, concepts, mechanisms)
  };
}

export function buildUnderstanding(text: string): MedicalDocument {
  const normalized = normalizeText(text);
  const entities = extractMedicalEntities(text);
  const concepts = mapMedicalConcepts(text);
  const sections = splitSections(text);
  const sentences = text.split(/(?<=[。！？.!?])\s+|\r?\n/u).map((item) => item.trim()).filter(Boolean);
  const relations = sentences.flatMap(relationFromSentence).slice(0, 24);
  const documentConcepts = [
    ...concepts.map((concept) => ({
      text: concept.normalizedTerm,
      type: concept.semanticType,
      confidence: concept.confidence
    })),
    ...entities.map((entity) => ({
      text: entity.text,
      type: entity.type,
      confidence: entity.confidence
    }))
  ].slice(0, 40);
  const knowledgeGraph = buildKnowledgeGraph(text, documentConcepts, relations);

  return {
    summary: normalized.slice(0, 240),
    concepts: documentConcepts,
    sections: sections.length ? sections : [{ title: "资料概览", text: text.slice(0, 1200) }],
    relations,
    knowledgeGraph,
    semanticEnrichment: {
      causalChainEnhanced: knowledgeGraph.causalChains.length > 0,
      pathologyPathways: knowledgeGraph.mechanisms,
      logicConnections: relations,
      knowledgeGraph
    }
  };
}
