import type { FileResource } from "@/types";
import { mockUser } from "./user";

export const mockFiles: FileResource[] = [
  {
    id: "file_physiology_circulation",
    userId: mockUser.id,
    title: "生理学循环系统强化笔记",
    fileName: "physiology-circulation.pdf",
    fileType: "PDF",
    sizeLabel: "4.8 MB",
    status: "completed",
    uploadedAt: "2026-06-16T20:10:00.000Z",
    summary: "重点覆盖心输出量、动脉血压形成、微循环调节和静脉回流。",
    chapters: ["心肌细胞电活动", "心输出量调节", "动脉血压", "微循环"],
    extractedKnowledgePointIds: ["kp_cardiac_output"]
  },
  {
    id: "file_pathology_inflammation",
    userId: mockUser.id,
    title: "病理学炎症反应课件",
    fileName: "pathology-inflammation.pptx",
    fileType: "PPTX",
    sizeLabel: "12.1 MB",
    status: "completed",
    uploadedAt: "2026-06-15T18:20:00.000Z",
    summary: "整理急性炎症、慢性炎症、肉芽肿性炎和炎症介质的考点。",
    chapters: ["急性炎症", "慢性炎症", "炎症介质", "炎症结局"],
    extractedKnowledgePointIds: ["kp_inflammation"]
  },
  {
    id: "file_internal_hypertension",
    userId: mockUser.id,
    title: "内科学高血压诊疗指南摘录",
    fileName: "hypertension-guideline.docx",
    fileType: "DOCX",
    sizeLabel: "1.6 MB",
    status: "parsing",
    uploadedAt: "2026-06-18T07:50:00.000Z",
    summary: "正在解析章节、推荐等级和治疗路径。",
    chapters: ["诊断标准", "危险分层", "药物治疗", "随访管理"],
    extractedKnowledgePointIds: ["kp_hypertension"]
  },
  {
    id: "file_english_case",
    userId: mockUser.id,
    title: "医学英语病例阅读材料",
    fileName: "medical-english-case.txt",
    fileType: "TXT",
    sizeLabel: "86 KB",
    status: "completed",
    uploadedAt: "2026-06-14T09:40:00.000Z",
    summary: "包含高血压、炎症和诊断相关英文病例表达。",
    chapters: ["Chief complaint", "Diagnosis", "Treatment plan"],
    extractedKnowledgePointIds: ["kp_diagnosis_terms"]
  },
  {
    id: "file_biochem_pending",
    userId: mockUser.id,
    title: "生物化学糖代谢框架",
    fileName: "biochemistry-glucose.xlsx",
    fileType: "Excel",
    sizeLabel: "640 KB",
    status: "pending",
    uploadedAt: "2026-06-18T08:20:00.000Z",
    summary: "等待进入解析队列，用于后续提取糖酵解、三羧酸循环和氧化磷酸化知识点。",
    chapters: ["糖酵解", "三羧酸循环", "氧化磷酸化"],
    extractedKnowledgePointIds: []
  },
  {
    id: "file_ocr_failed",
    userId: mockUser.id,
    title: "影像学手写笔记照片",
    fileName: "radiology-notes.jpg",
    fileType: "图片 OCR",
    sizeLabel: "3.2 MB",
    status: "failed",
    uploadedAt: "2026-06-13T22:15:00.000Z",
    summary: "图片清晰度不足，建议重新上传或接入更强 OCR 服务后重试。",
    chapters: [],
    extractedKnowledgePointIds: []
  }
];
