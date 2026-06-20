import type { Question, UserQuestionRecord } from "@/types";
import { mockUser } from "./user";

export const mockQuestions: Question[] = [
  {
    id: "q_phys_001",
    subject: "生理学",
    chapter: "循环系统",
    difficulty: "medium",
    type: "single",
    stem: "在其他条件不变时，静脉回心血量增加最直接引起的变化是：",
    options: [
      { id: "A", label: "A", content: "心率显著下降" },
      { id: "B", label: "B", content: "心室舒张末期容积增加" },
      { id: "C", label: "C", content: "外周阻力立即升高" },
      { id: "D", label: "D", content: "心肌兴奋性下降" }
    ],
    correctOptionIds: ["B"],
    analysis: "回心血量增加使前负荷增加，心室舒张末期容积增大，依据 Frank-Starling 机制每搏输出量增加。",
    sourceProvider: "MockQuestionBankProvider",
    relatedKnowledgePointIds: ["kp_cardiac_output"]
  },
  {
    id: "q_path_001",
    subject: "病理学",
    chapter: "炎症",
    difficulty: "medium",
    type: "single",
    stem: "急性炎症早期血管反应中最典型的改变是：",
    options: [
      { id: "A", label: "A", content: "小动脉短暂收缩后扩张" },
      { id: "B", label: "B", content: "纤维母细胞大量增殖" },
      { id: "C", label: "C", content: "肉芽肿形成" },
      { id: "D", label: "D", content: "胶原沉积为主" }
    ],
    correctOptionIds: ["A"],
    analysis: "急性炎症早期可出现短暂小动脉收缩，随后血管扩张和通透性增加，导致红、热、肿等表现。",
    sourceProvider: "MockQuestionBankProvider",
    relatedKnowledgePointIds: ["kp_inflammation"]
  },
  {
    id: "q_pharm_001",
    subject: "药理学",
    chapter: "心血管药理",
    difficulty: "easy",
    type: "single",
    stem: "β受体阻滞剂用于降压的机制不包括：",
    options: [
      { id: "A", label: "A", content: "降低心输出量" },
      { id: "B", label: "B", content: "抑制肾素释放" },
      { id: "C", label: "C", content: "阻断突触前 β 受体调节" },
      { id: "D", label: "D", content: "直接扩张所有小动脉平滑肌" }
    ],
    correctOptionIds: ["D"],
    analysis: "β受体阻滞剂主要通过降低心率和心肌收缩力、减少肾素释放等降压，并非直接扩张所有小动脉。",
    sourceProvider: "MockQuestionBankProvider",
    relatedKnowledgePointIds: ["kp_beta_blocker"]
  },
  {
    id: "q_internal_001",
    subject: "内科学",
    chapter: "高血压",
    difficulty: "hard",
    type: "single",
    stem: "评估原发性高血压患者总体心血管风险时，最不应忽略的是：",
    options: [
      { id: "A", label: "A", content: "血压分级" },
      { id: "B", label: "B", content: "危险因素与靶器官损害" },
      { id: "C", label: "C", content: "患者单次门诊心率" },
      { id: "D", label: "D", content: "合并临床疾病" }
    ],
    correctOptionIds: ["B"],
    analysis: "高血压风险分层需要综合血压水平、危险因素、靶器官损害、合并疾病。题干强调最不应忽略的是风险评估核心维度。",
    sourceProvider: "MockQuestionBankProvider",
    relatedKnowledgePointIds: ["kp_hypertension"]
  }
];

export const mockQuestionRecords: UserQuestionRecord[] = [
  {
    id: "record_001",
    userId: mockUser.id,
    questionId: "q_path_001",
    selectedOptionIds: ["B"],
    isCorrect: false,
    mistakeReason: "机制理解错误",
    aiAnalysis: "把慢性炎症修复阶段的纤维母细胞增殖误套到急性炎症早期血管反应。",
    lastAnsweredAt: "2026-06-17T20:30:00.000Z"
  },
  {
    id: "record_002",
    userId: mockUser.id,
    questionId: "q_internal_001",
    selectedOptionIds: ["C"],
    isCorrect: false,
    mistakeReason: "临床推理错误",
    aiAnalysis: "单次心率可以作为临床观察信息，但不是高血压总体风险分层核心依据。",
    lastAnsweredAt: "2026-06-17T21:10:00.000Z"
  }
];
