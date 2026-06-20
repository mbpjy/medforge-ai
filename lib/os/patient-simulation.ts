import type { MedicalEntity } from "@/lib/medical/medical-ner";
import type { MedicalReasoningResult } from "@/lib/medical/medical-reasoning-engine";
import type { MedicalOSMode } from "@/lib/os/mode-switcher";

export interface VirtualPatient {
  chiefComplaint: string;
  symptoms: string[];
  history: string[];
  vitals: {
    bloodPressure: string;
    heartRate: string;
    respiratoryRate: string;
    temperature: string;
    oxygenSaturation: string;
  };
  possibleDisease: string;
}

function unique(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function symptomsFromText(text: string) {
  const symptoms: string[] = [];
  const rules: Array<[string[], string]> = [
    [["胸痛", "chest pain"], "胸痛"],
    [["呼吸困难", "dyspnea", "shortness of breath"], "呼吸困难"],
    [["水肿", "edema", "swelling"], "水肿"],
    [["头痛", "headache"], "头痛"],
    [["发热", "fever"], "发热"],
    [["乏力", "fatigue"], "乏力"],
    [["口渴", "thirst"], "口渴/多饮"]
  ];
  const normalized = text.toLowerCase();

  for (const [signals, symptom] of rules) {
    if (signals.some((signal) => normalized.includes(signal.toLowerCase()))) symptoms.push(symptom);
  }

  return unique(symptoms);
}

function diseaseFromEntities(entities: MedicalEntity[]) {
  return entities.find((entity) => entity.type === "disease")?.text;
}

function vitalsFor(reasoning: MedicalReasoningResult) {
  const hasHypertension = reasoning.structuredUnderstanding.normalizedTerms.includes("高血压");
  const hasRespiratory = reasoning.structuredUnderstanding.semanticContext.normalizedText.toLowerCase().includes("respiratory");
  const hasFever = reasoning.structuredUnderstanding.normalizedTerms.includes("发热");

  return {
    bloodPressure: hasHypertension ? "168/102 mmHg" : "122/78 mmHg",
    heartRate: hasHypertension ? "96/min" : "78/min",
    respiratoryRate: hasRespiratory ? "28/min" : "18/min",
    temperature: hasFever ? "38.6 C" : "36.8 C",
    oxygenSaturation: hasRespiratory ? "90%" : "98%"
  };
}

export function createVirtualPatient(input: {
  userInput: string;
  mode: MedicalOSMode;
  reasoning: MedicalReasoningResult;
}): VirtualPatient {
  const symptoms = symptomsFromText(input.userInput);
  const possibleDisease =
    diseaseFromEntities(input.reasoning.entities) ??
    input.reasoning.structuredUnderstanding.normalizedTerms.find((term) => ["高血压", "糖尿病", "心肌梗死", "心力衰竭", "慢性肾病"].includes(term)) ??
    "待鉴别医学问题";

  return {
    chiefComplaint:
      symptoms.length > 0
        ? `患者主诉：${symptoms.slice(0, 2).join("、")}`
        : input.mode === "clinical"
          ? "患者主诉：需要围绕当前问题补充问诊信息"
          : "学习病例：围绕当前医学问题构建模拟患者",
    symptoms: symptoms.length ? symptoms : ["症状信息不足，需补充发生时间、诱因、持续时间和伴随表现"],
    history: [
      "既往史、用药史、过敏史待补充。",
      input.reasoning.systems.length ? `重点追问系统：${input.reasoning.systems.join("、")}` : "需进一步明确受累系统。"
    ],
    vitals: vitalsFor(input.reasoning),
    possibleDisease
  };
}
