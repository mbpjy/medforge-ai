export type MedicalSystem = "cardiovascular" | "endocrine" | "renal" | "respiratory" | "general";

export interface CausalNode {
  id: string;
  label: string;
  aliases: string[];
  system: MedicalSystem;
}

export interface CausalEdge {
  from: string;
  to: string;
  mechanism: string;
  confidence: number;
}

export interface MedicalCausalChain {
  nodeIds: string[];
  labels: string[];
  mechanisms: string[];
  system: MedicalSystem;
  confidence: number;
}

export interface MedicalCausalGraph {
  nodes: CausalNode[];
  edges: CausalEdge[];
}

const nodes: CausalNode[] = [
  {
    id: "raas",
    label: "RAAS",
    aliases: ["RAAS", "renin angiotensin aldosterone system", "肾素-血管紧张素-醛固酮系统"],
    system: "cardiovascular"
  },
  {
    id: "renin",
    label: "Renin",
    aliases: ["renin", "肾素"],
    system: "renal"
  },
  {
    id: "angiotensin_ii",
    label: "Angiotensin II",
    aliases: ["angiotensin II", "Ang II", "血管紧张素II"],
    system: "cardiovascular"
  },
  {
    id: "vasoconstriction",
    label: "Vasoconstriction",
    aliases: ["vasoconstriction", "vascular constriction", "血管收缩"],
    system: "cardiovascular"
  },
  {
    id: "peripheral_resistance",
    label: "Increased Peripheral Resistance",
    aliases: ["peripheral resistance", "systemic vascular resistance", "外周阻力", "外周血管阻力"],
    system: "cardiovascular"
  },
  {
    id: "hypertension",
    label: "Hypertension",
    aliases: ["hypertension", "high blood pressure", "高血压", "血压升高"],
    system: "cardiovascular"
  },
  {
    id: "aldosterone",
    label: "Aldosterone",
    aliases: ["aldosterone", "醛固酮"],
    system: "endocrine"
  },
  {
    id: "sodium_retention",
    label: "Sodium and Water Retention",
    aliases: ["sodium retention", "water retention", "水钠潴留", "钠水潴留"],
    system: "renal"
  },
  {
    id: "blood_volume",
    label: "Increased Blood Volume",
    aliases: ["blood volume", "plasma volume", "血容量", "循环血容量"],
    system: "cardiovascular"
  },
  {
    id: "insulin_resistance",
    label: "Insulin Resistance",
    aliases: ["insulin resistance", "胰岛素抵抗"],
    system: "endocrine"
  },
  {
    id: "hyperglycemia",
    label: "Hyperglycemia",
    aliases: ["hyperglycemia", "high glucose", "高血糖"],
    system: "endocrine"
  },
  {
    id: "diabetes",
    label: "Diabetes Mellitus",
    aliases: ["diabetes", "diabetes mellitus", "糖尿病"],
    system: "endocrine"
  },
  {
    id: "gfr_decline",
    label: "Reduced GFR",
    aliases: ["reduced GFR", "low GFR", "GFR decline", "肾小球滤过率下降"],
    system: "renal"
  },
  {
    id: "fluid_overload",
    label: "Fluid Overload",
    aliases: ["fluid overload", "volume overload", "容量负荷过重", "液体潴留"],
    system: "renal"
  },
  {
    id: "edema",
    label: "Edema",
    aliases: ["edema", "swelling", "水肿"],
    system: "renal"
  }
];

const edges: CausalEdge[] = [
  { from: "renin", to: "raas", mechanism: "肾素释放启动 RAAS 级联反应。", confidence: 0.86 },
  { from: "raas", to: "angiotensin_ii", mechanism: "RAAS 激活增加血管紧张素 II 生成。", confidence: 0.92 },
  { from: "angiotensin_ii", to: "vasoconstriction", mechanism: "血管紧张素 II 促进小动脉收缩。", confidence: 0.94 },
  { from: "vasoconstriction", to: "peripheral_resistance", mechanism: "血管收缩使外周血管阻力升高。", confidence: 0.92 },
  { from: "peripheral_resistance", to: "hypertension", mechanism: "外周阻力升高推动动脉压升高。", confidence: 0.9 },
  { from: "raas", to: "aldosterone", mechanism: "RAAS 激活促进醛固酮分泌。", confidence: 0.9 },
  { from: "aldosterone", to: "sodium_retention", mechanism: "醛固酮促进肾小管钠水重吸收。", confidence: 0.92 },
  { from: "sodium_retention", to: "blood_volume", mechanism: "水钠潴留使循环血容量增加。", confidence: 0.88 },
  { from: "blood_volume", to: "hypertension", mechanism: "血容量增加提高心输出量和动脉压。", confidence: 0.86 },
  { from: "insulin_resistance", to: "hyperglycemia", mechanism: "胰岛素抵抗降低外周组织摄糖能力。", confidence: 0.9 },
  { from: "hyperglycemia", to: "diabetes", mechanism: "持续高血糖支持糖尿病病理状态。", confidence: 0.88 },
  { from: "gfr_decline", to: "fluid_overload", mechanism: "肾小球滤过率下降削弱水钠排泄。", confidence: 0.86 },
  { from: "fluid_overload", to: "edema", mechanism: "容量负荷过重增加组织液积聚风险。", confidence: 0.86 },
  { from: "fluid_overload", to: "hypertension", mechanism: "容量负荷过重可使血容量和血压升高。", confidence: 0.82 }
];

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function containsAlias(text: string, node: CausalNode) {
  const normalizedText = normalize(text);
  return node.aliases.some((alias) => normalizedText.includes(normalize(alias)));
}

function getNodeById(graph: MedicalCausalGraph, id: string) {
  return graph.nodes.find((node) => node.id === id);
}

function outgoingEdges(graph: MedicalCausalGraph, nodeId: string) {
  return graph.edges.filter((edge) => edge.from === nodeId);
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function chainSystem(labels: CausalNode[]) {
  const counts = labels.reduce<Record<MedicalSystem, number>>(
    (acc, node) => {
      acc[node.system] += 1;
      return acc;
    },
    { cardiovascular: 0, endocrine: 0, renal: 0, respiratory: 0, general: 0 }
  );

  return (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "general") as MedicalSystem;
}

export function buildMedicalCausalGraph(): MedicalCausalGraph {
  return {
    nodes: nodes.map((node) => ({ ...node, aliases: [...node.aliases] })),
    edges: edges.map((edge) => ({ ...edge }))
  };
}

export function findCausalChains(text: string, maxDepth = 5): MedicalCausalChain[] {
  const graph = buildMedicalCausalGraph();
  const matchedNodeIds = new Set(graph.nodes.filter((node) => containsAlias(text, node)).map((node) => node.id));
  const chains: MedicalCausalChain[] = [];

  function walk(currentId: string, path: string[], mechanisms: string[], scores: number[]) {
    if (path.length >= 2) {
      const pathNodes = path.map((id) => getNodeById(graph, id)).filter(Boolean) as CausalNode[];
      chains.push({
        nodeIds: [...path],
        labels: pathNodes.map((node) => node.label),
        mechanisms: [...mechanisms],
        system: chainSystem(pathNodes),
        confidence: Number(average(scores).toFixed(2))
      });
    }

    if (path.length >= maxDepth) return;

    for (const edge of outgoingEdges(graph, currentId)) {
      if (path.includes(edge.to)) continue;
      walk(edge.to, [...path, edge.to], [...mechanisms, edge.mechanism], [...scores, edge.confidence]);
    }
  }

  for (const nodeId of matchedNodeIds) {
    walk(nodeId, [nodeId], [], []);
  }

  return chains
    .filter((chain) => chain.nodeIds.some((id) => matchedNodeIds.has(id)))
    .sort((a, b) => b.nodeIds.length - a.nodeIds.length || b.confidence - a.confidence)
    .slice(0, 8);
}

export function formatCausalChain(chain: MedicalCausalChain) {
  return chain.labels.join(" -> ");
}
