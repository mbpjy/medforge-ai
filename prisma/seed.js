const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const schools = [
  {
    id: "school_pumc",
    name: "北京协和医学院",
    region: "北京",
    specialties: ["临床医学", "基础医学", "护理学"],
    tags: ["双一流", "医学强校", "科研资源密集"],
    officialUrl: "https://www.pumc.edu.cn/",
    graduateUrl: "https://graduate.pumc.edu.cn/",
    admissionGuideUrl: "https://graduate.pumc.edu.cn/zsw/",
    majorCatalogUrl: "https://graduate.pumc.edu.cn/zsw/",
    cutoffUrl: "https://graduate.pumc.edu.cn/zsw/",
    admissionListUrl: "https://graduate.pumc.edu.cn/zsw/",
    transferNoticeUrl: "https://graduate.pumc.edu.cn/zsw/",
    tutorInfoUrl: "https://www.pumc.edu.cn/",
    infoUpdatedAt: new Date("2026-06-20T00:00:00.000Z")
  },
  {
    id: "school_fudan_med",
    name: "复旦大学上海医学院",
    region: "上海",
    specialties: ["临床医学", "公共卫生", "药学"],
    tags: ["综合大学", "附属医院资源", "华东"],
    officialUrl: "https://shmc.fudan.edu.cn/",
    graduateUrl: "https://gsao.fudan.edu.cn/",
    admissionGuideUrl: "https://gsao.fudan.edu.cn/",
    majorCatalogUrl: "https://gsao.fudan.edu.cn/",
    cutoffUrl: "https://gsao.fudan.edu.cn/",
    admissionListUrl: "https://gsao.fudan.edu.cn/",
    transferNoticeUrl: "https://gsao.fudan.edu.cn/",
    tutorInfoUrl: "https://shmc.fudan.edu.cn/",
    infoUpdatedAt: new Date("2026-06-20T00:00:00.000Z")
  },
  {
    id: "school_sun_yatsen",
    name: "中山大学中山医学院",
    region: "广东",
    specialties: ["临床医学", "基础医学", "法医学"],
    tags: ["华南", "综合实力", "临床资源"],
    officialUrl: "https://zssom.sysu.edu.cn/",
    graduateUrl: "https://graduate.sysu.edu.cn/",
    admissionGuideUrl: "https://graduate.sysu.edu.cn/zsw/",
    majorCatalogUrl: "https://graduate.sysu.edu.cn/zsw/",
    cutoffUrl: "https://graduate.sysu.edu.cn/zsw/",
    admissionListUrl: "https://graduate.sysu.edu.cn/zsw/",
    transferNoticeUrl: "https://graduate.sysu.edu.cn/zsw/",
    tutorInfoUrl: "https://zssom.sysu.edu.cn/",
    infoUpdatedAt: new Date("2026-06-20T00:00:00.000Z")
  }
];

async function main() {
  for (const school of schools) {
    await prisma.school.upsert({
      where: { id: school.id },
      update: school,
      create: school
    });
  }

  console.log(`Seeded ${schools.length} schools.`);
}

main()
  .catch((error) => {
    console.error("School seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
