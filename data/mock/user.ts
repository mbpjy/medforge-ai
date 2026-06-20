import type { User, UserSchoolTarget } from "@/types";

export const mockUser: User = {
  id: "user_demo_001",
  name: "林知行",
  email: "student@medforge.local",
  role: "student",
  targetExam: "医学考研 306 西医综合",
  currentStage: "强化阶段",
  createdAt: "2026-02-18T08:00:00.000Z",
  updatedAt: "2026-06-17T22:00:00.000Z"
};

export const mockSchoolTargets: UserSchoolTarget[] = [
  {
    id: "target_001",
    userId: mockUser.id,
    schoolId: "school_pumc",
    targetMajor: "内科学",
    priority: "冲刺",
    note: "重点跟踪复试线、导师方向和招生简章更新时间。"
  },
  {
    id: "target_002",
    userId: mockUser.id,
    schoolId: "school_westchina",
    targetMajor: "临床医学",
    priority: "稳妥",
    note: "关注华西临床方向目录和拟录取名单。"
  }
];
