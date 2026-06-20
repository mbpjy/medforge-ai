import type { EnglishItem } from "@/types";
import { mockUser } from "./user";

export const mockEnglishItems: EnglishItem[] = [
  {
    id: "eng_hypertension",
    userId: mockUser.id,
    term: "hypertension",
    translation: "高血压",
    type: "vocabulary",
    root: "tens",
    affix: "hyper-",
    example: "Long-standing hypertension increases the risk of left ventricular hypertrophy.",
    note: "hyper- 表示过高，tension 与压力相关。",
    masteryLevel: "mastered",
    nextReviewAt: "2026-06-22T08:00:00.000Z"
  },
  {
    id: "eng_inflammation",
    userId: mockUser.id,
    term: "inflammation",
    translation: "炎症",
    type: "vocabulary",
    root: "flamm",
    affix: "in-",
    example: "Acute inflammation is characterized by edema and neutrophil infiltration.",
    note: "常与 acute、chronic、mediator、exudate 搭配出现。",
    masteryLevel: "fuzzy",
    nextReviewAt: "2026-06-18T15:00:00.000Z"
  },
  {
    id: "eng_diagnosis",
    userId: mockUser.id,
    term: "diagnosis",
    translation: "诊断",
    type: "vocabulary",
    root: "gnos",
    affix: "dia-",
    example: "The diagnosis should be confirmed by repeated blood pressure measurements.",
    note: "differential diagnosis 表示鉴别诊断。",
    masteryLevel: "mastered",
    nextReviewAt: "2026-06-25T09:00:00.000Z"
  },
  {
    id: "eng_grammar_passive",
    userId: mockUser.id,
    term: "is characterized by",
    translation: "以……为特征",
    type: "grammar",
    example: "Acute inflammation is characterized by vasodilation and increased vascular permeability.",
    note: "医学论文和教材常用被动结构描述疾病、反应或病理改变的典型特征。",
    masteryLevel: "fuzzy",
    nextReviewAt: "2026-06-20T08:30:00.000Z"
  },
  {
    id: "eng_sentence_001",
    userId: mockUser.id,
    term: "Long sentence: Although...",
    translation: "让步状语从句 + 主句 + 非谓语结构",
    type: "sentence",
    example:
      "Although the patient's symptoms improved after treatment, persistent elevation of inflammatory markers suggested ongoing tissue injury.",
    note: "先定位 although 从句，再看主句谓语 suggested，最后处理 ongoing tissue injury。",
    masteryLevel: "unknown",
    nextReviewAt: "2026-06-18T20:00:00.000Z"
  }
];

export const englishSuggestions = [
  "把 hypertension、diagnosis、inflammation 放入同一病例语境复述。",
  "长难句先找谓语，再拆从句和非谓语，不要从第一个单词硬译。",
  "错词本优先复习 root/affix，而不是只背中文释义。"
];
