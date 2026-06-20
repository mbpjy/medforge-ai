export type MedicalConceptType = "disease" | "symptom" | "drug" | "anatomy" | "hormone" | "physiology" | "lab";

export interface UMLSConcept {
  id: string;
  sourceTerm: string;
  normalizedTerm: string;
  canonicalName: string;
  chineseName: string;
  semanticType: MedicalConceptType;
  synonyms: string[];
  confidence: number;
}

interface ConceptEntry {
  id: string;
  canonicalName: string;
  chineseName: string;
  semanticType: MedicalConceptType;
  synonyms: string[];
}

const conceptEntries: ConceptEntry[] = [
  {
    id: "C-MF-HTN",
    canonicalName: "Hypertension",
    chineseName: "高血压",
    semanticType: "disease",
    synonyms: ["hypertension", "high blood pressure", "HTN", "elevated blood pressure", "高血压", "血压升高"]
  },
  {
    id: "C-MF-DM",
    canonicalName: "Diabetes Mellitus",
    chineseName: "糖尿病",
    semanticType: "disease",
    synonyms: ["diabetes", "diabetes mellitus", "DM", "hyperglycemia", "高血糖", "糖尿病"]
  },
  {
    id: "C-MF-HF",
    canonicalName: "Heart Failure",
    chineseName: "心力衰竭",
    semanticType: "disease",
    synonyms: ["heart failure", "cardiac failure", "CHF", "心衰", "心力衰竭"]
  },
  {
    id: "C-MF-CKD",
    canonicalName: "Chronic Kidney Disease",
    chineseName: "慢性肾病",
    semanticType: "disease",
    synonyms: ["chronic kidney disease", "CKD", "renal insufficiency", "慢性肾病", "慢性肾脏病", "肾功能不全"]
  },
  {
    id: "C-MF-MI",
    canonicalName: "Myocardial Infarction",
    chineseName: "心肌梗死",
    semanticType: "disease",
    synonyms: ["myocardial infarction", "MI", "heart attack", "心肌梗死", "心梗"]
  },
  {
    id: "C-MF-HYPERTHYROID",
    canonicalName: "Hyperthyroidism",
    chineseName: "甲状腺功能亢进",
    semanticType: "disease",
    synonyms: ["hyperthyroidism", "thyrotoxicosis", "甲亢", "甲状腺功能亢进"]
  },
  {
    id: "C-MF-HYPOTHYROID",
    canonicalName: "Hypothyroidism",
    chineseName: "甲状腺功能减退",
    semanticType: "disease",
    synonyms: ["hypothyroidism", "myxedema", "甲减", "甲状腺功能减退"]
  },
  {
    id: "C-MF-FEVER",
    canonicalName: "Fever",
    chineseName: "发热",
    semanticType: "symptom",
    synonyms: ["fever", "pyrexia", "febrile", "发热", "发烧"]
  },
  {
    id: "C-MF-EDEMA",
    canonicalName: "Edema",
    chineseName: "水肿",
    semanticType: "symptom",
    synonyms: ["edema", "oedema", "swelling", "水肿", "浮肿"]
  },
  {
    id: "C-MF-DYSPNEA",
    canonicalName: "Dyspnea",
    chineseName: "呼吸困难",
    semanticType: "symptom",
    synonyms: ["dyspnea", "shortness of breath", "SOB", "breathlessness", "呼吸困难", "气促"]
  },
  {
    id: "C-MF-ACEI",
    canonicalName: "ACE Inhibitor",
    chineseName: "血管紧张素转换酶抑制剂",
    semanticType: "drug",
    synonyms: ["ACE inhibitor", "ACEI", "angiotensin converting enzyme inhibitor", "captopril", "enalapril", "普利类", "血管紧张素转换酶抑制剂"]
  },
  {
    id: "C-MF-ARB",
    canonicalName: "Angiotensin Receptor Blocker",
    chineseName: "血管紧张素受体阻滞剂",
    semanticType: "drug",
    synonyms: ["ARB", "angiotensin receptor blocker", "losartan", "valsartan", "沙坦类", "血管紧张素受体阻滞剂"]
  },
  {
    id: "C-MF-METFORMIN",
    canonicalName: "Metformin",
    chineseName: "二甲双胍",
    semanticType: "drug",
    synonyms: ["metformin", "glucophage", "二甲双胍"]
  },
  {
    id: "C-MF-DIURETIC",
    canonicalName: "Diuretic",
    chineseName: "利尿剂",
    semanticType: "drug",
    synonyms: ["diuretic", "furosemide", "hydrochlorothiazide", "利尿剂", "呋塞米", "氢氯噻嗪"]
  },
  {
    id: "C-MF-HEART",
    canonicalName: "Heart",
    chineseName: "心脏",
    semanticType: "anatomy",
    synonyms: ["heart", "cardiac", "myocardium", "心脏", "心肌"]
  },
  {
    id: "C-MF-KIDNEY",
    canonicalName: "Kidney",
    chineseName: "肾脏",
    semanticType: "anatomy",
    synonyms: ["kidney", "renal", "nephron", "glomerulus", "肾脏", "肾", "肾单位", "肾小球"]
  },
  {
    id: "C-MF-PANCREAS",
    canonicalName: "Pancreas",
    chineseName: "胰腺",
    semanticType: "anatomy",
    synonyms: ["pancreas", "pancreatic", "islet", "胰腺", "胰岛"]
  },
  {
    id: "C-MF-ADRENAL",
    canonicalName: "Adrenal Gland",
    chineseName: "肾上腺",
    semanticType: "anatomy",
    synonyms: ["adrenal gland", "adrenal cortex", "adrenal medulla", "肾上腺", "肾上腺皮质", "肾上腺髓质"]
  },
  {
    id: "C-MF-INSULIN",
    canonicalName: "Insulin",
    chineseName: "胰岛素",
    semanticType: "hormone",
    synonyms: ["insulin", "胰岛素"]
  },
  {
    id: "C-MF-RAAS",
    canonicalName: "Renin Angiotensin Aldosterone System",
    chineseName: "肾素-血管紧张素-醛固酮系统",
    semanticType: "physiology",
    synonyms: ["RAAS", "renin angiotensin aldosterone system", "renin-angiotensin system", "肾素-血管紧张素-醛固酮系统", "肾素血管紧张素系统"]
  },
  {
    id: "C-MF-RENIN",
    canonicalName: "Renin",
    chineseName: "肾素",
    semanticType: "hormone",
    synonyms: ["renin", "肾素"]
  },
  {
    id: "C-MF-ANGII",
    canonicalName: "Angiotensin II",
    chineseName: "血管紧张素II",
    semanticType: "hormone",
    synonyms: ["angiotensin II", "angiotensin 2", "Ang II", "血管紧张素II", "血管紧张素2"]
  },
  {
    id: "C-MF-ALDOSTERONE",
    canonicalName: "Aldosterone",
    chineseName: "醛固酮",
    semanticType: "hormone",
    synonyms: ["aldosterone", "醛固酮"]
  },
  {
    id: "C-MF-TSH",
    canonicalName: "Thyroid Stimulating Hormone",
    chineseName: "促甲状腺激素",
    semanticType: "hormone",
    synonyms: ["TSH", "thyroid stimulating hormone", "促甲状腺激素"]
  },
  {
    id: "C-MF-BP",
    canonicalName: "Blood Pressure",
    chineseName: "血压",
    semanticType: "physiology",
    synonyms: ["blood pressure", "BP", "arterial pressure", "血压", "动脉压"]
  },
  {
    id: "C-MF-GFR",
    canonicalName: "Glomerular Filtration Rate",
    chineseName: "肾小球滤过率",
    semanticType: "lab",
    synonyms: ["GFR", "eGFR", "glomerular filtration rate", "肾小球滤过率"]
  }
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isAsciiTerm(value: string) {
  return /^[\x00-\x7F]+$/.test(value);
}

function matchesTerm(text: string, term: string) {
  if (isAsciiTerm(term)) {
    const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegExp(term)}([^a-zA-Z0-9]|$)`, "i");
    return pattern.test(text);
  }

  return text.includes(term);
}

function confidenceFor(sourceTerm: string, entry: ConceptEntry) {
  if (sourceTerm === entry.chineseName || sourceTerm.toLowerCase() === entry.canonicalName.toLowerCase()) return 0.98;
  return sourceTerm.length <= 3 ? 0.82 : 0.92;
}

export function mapMedicalTerm(term: string): UMLSConcept | null {
  const normalizedInput = term.trim();
  if (!normalizedInput) return null;

  for (const entry of conceptEntries) {
    const matched = entry.synonyms.find((synonym) => synonym.toLowerCase() === normalizedInput.toLowerCase());
    if (!matched) continue;

    return {
      id: entry.id,
      sourceTerm: term,
      normalizedTerm: entry.chineseName,
      canonicalName: entry.canonicalName,
      chineseName: entry.chineseName,
      semanticType: entry.semanticType,
      synonyms: entry.synonyms,
      confidence: confidenceFor(matched, entry)
    };
  }

  return null;
}

export function mapMedicalConcepts(textOrTerms: string | string[]): UMLSConcept[] {
  const haystack = Array.isArray(textOrTerms) ? textOrTerms.join("\n") : textOrTerms;
  const concepts = new Map<string, UMLSConcept>();

  for (const entry of conceptEntries) {
    const matched = entry.synonyms.find((synonym) => matchesTerm(haystack, synonym));
    if (!matched) continue;

    concepts.set(entry.id, {
      id: entry.id,
      sourceTerm: matched,
      normalizedTerm: entry.chineseName,
      canonicalName: entry.canonicalName,
      chineseName: entry.chineseName,
      semanticType: entry.semanticType,
      synonyms: entry.synonyms,
      confidence: confidenceFor(matched, entry)
    });
  }

  return Array.from(concepts.values()).sort((a, b) => b.confidence - a.confidence || a.normalizedTerm.localeCompare(b.normalizedTerm));
}

export function normalizeMedicalTerms(textOrTerms: string | string[]) {
  return Array.from(new Set(mapMedicalConcepts(textOrTerms).map((concept) => concept.normalizedTerm)));
}

export function getMedicalConceptLexicon() {
  return conceptEntries.map((entry) => ({ ...entry, synonyms: [...entry.synonyms] }));
}
