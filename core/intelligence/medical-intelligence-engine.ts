import { extractMedicalEntities, type MedicalEntity } from "@/lib/medical/medical-ner";
import { mapMedicalConcepts, normalizeMedicalTerms, type UMLSConcept } from "@/lib/medical/umls-mapper";
import { semanticProcess, type EnhancedSemanticContext } from "@/lib/semantic/semantic-engine";
import type { UnifiedMedicalInput } from "@/core/input/unified-input";

export interface MedicalChunk {
  id: string;
  text: string;
  tokenEstimate: number;
  normalizedTerms: string[];
  medicalEntities: MedicalEntity[];
}

export interface StructuredMedicalContext {
  inputId: string;
  semanticContext: EnhancedSemanticContext;
  normalizedTerms: string[];
  medicalEntities: MedicalEntity[];
  umlsMappedConcepts: UMLSConcept[];
  chunks: MedicalChunk[];
  summary: string;
}

function chunkText(text: string, chunkSize = 1200) {
  const chunks: string[] = [];
  for (let index = 0; index < text.length; index += chunkSize) {
    chunks.push(text.slice(index, index + chunkSize));
  }
  return chunks.length ? chunks : [text];
}

function estimateTokens(text: string) {
  return Math.ceil(text.length / 3);
}

function buildChunks(text: string): MedicalChunk[] {
  return chunkText(text).map((chunk, index) => ({
    id: `chunk_${index + 1}`,
    text: chunk,
    tokenEstimate: estimateTokens(chunk),
    normalizedTerms: normalizeMedicalTerms(chunk),
    medicalEntities: extractMedicalEntities(chunk)
  }));
}

export function buildStructuredMedicalContext(input: UnifiedMedicalInput): StructuredMedicalContext {
  const semanticContext = semanticProcess({
    text: input.content,
    source: input.source === "file" ? "file" : input.source === "messages" ? "chat" : "unknown"
  });
  const umlsMappedConcepts = mapMedicalConcepts([
    input.content,
    ...semanticContext.normalizedTerms,
    ...semanticContext.medicalEntities.map((entity) => entity.text)
  ]);
  const medicalEntities = extractMedicalEntities(input.content);
  const normalizedTerms = normalizeMedicalTerms([
    input.content,
    ...semanticContext.normalizedTerms,
    ...medicalEntities.map((entity) => entity.text)
  ]);
  const chunks = buildChunks(input.content);

  return {
    inputId: input.id,
    semanticContext,
    normalizedTerms,
    medicalEntities,
    umlsMappedConcepts,
    chunks,
    summary: [
      `domain=${semanticContext.domain}`,
      normalizedTerms.length ? `terms=${normalizedTerms.slice(0, 8).join(",")}` : "terms=none",
      medicalEntities.length ? `entities=${medicalEntities.length}` : "entities=0",
      `chunks=${chunks.length}`
    ].join("; ")
  };
}
