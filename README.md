# MedForge AI / 医研智学 AI

MedForge AI 是一个面向医学生、医学考研学生、医学英语学习者，以及护理、药学、检验、影像、口腔等医学相关学生的 AI 学习平台。

V2 已将主要业务数据流切换为 PostgreSQL + Prisma + Repository，资料、知识点、复习任务、做题记录、学习报告和用户统计不再以样例数据作为主数据源。

## 技术栈

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui 风格轻量组件
- Lucide Icons
- Recharts
- Prisma
- PostgreSQL
- DeepSeek API Provider
- PostgreSQL QuestionBank Provider

## 安装方法

```bash
npm install
```

## 启动方法

```bash
npm run dev
```

默认访问：

```txt
http://localhost:3000
```

根路径 `/` 会自动跳转到 `/dashboard`。

## DeepSeek API Key 配置

复制 `.env.example` 为 `.env.local`，填入：

```env
DEEPSEEK_API_KEY=你的 DeepSeek Key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/medforge_ai?schema=public
NEXT_PUBLIC_APP_NAME=MedForge AI
```

DeepSeek Key 只从 `.env.local` 读取，不允许硬编码到页面或客户端代码。

## AI 模式说明

未检测到 `DEEPSEEK_API_KEY` 时，系统会自动使用本地兜底模式，并在界面显示 `当前运行于 Mock 模式`。

检测到 `DEEPSEEK_API_KEY` 时，`/api/ai/chat` 与 `/api/ai/analyze-file` 会调用 DeepSeek。

AI 服务失败时会返回友好提示，页面不会白屏。

## PostgreSQL 配置说明

`.env.local` 必须配置 PostgreSQL 连接字符串：

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/medforge_ai?schema=public
```

如果本机使用 Docker，可启动 PostgreSQL 后再运行 Prisma migration：

```bash
docker run --name medforge-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=medforge_ai -p 5432:5432 -d postgres:16
```

如果使用云数据库，请将 `DATABASE_URL` 替换为云厂商提供的 PostgreSQL URL。

## Prisma Migration 说明

生成 Prisma Client：

```bash
npm run prisma:generate
```

首次创建数据库表：

```bash
npx prisma migrate dev --name init
```

生产环境部署迁移：

```bash
npx prisma migrate deploy
```

验证数据库连接和 schema：

```bash
npx prisma validate
```

数据库验收接口：

```txt
/api/debug/database
```

返回：

```json
{
  "users": 1,
  "files": 1,
  "knowledgePoints": 6,
  "reviewTasks": 36,
  "status": "connected"
}
```

## 数据库排错说明

如果 `/api/debug/database` 返回 `DATABASE_URL 未配置`：

1. 检查 `.env.local` 是否存在 `DATABASE_URL`。
2. 确认 PostgreSQL 服务已启动。
3. 确认数据库名、用户名、密码、端口正确。
4. 运行 `npx prisma migrate dev --name init` 创建表。
5. 修改 `.env.local` 后重启 Next.js dev server。

## 题库 Provider 接入说明

题库 Provider 位于：

```txt
/lib/question-bank/provider.ts
```

当前默认使用 `DatabaseQuestionBankProvider`，读取本项目 PostgreSQL `Question` 表。

已预留第三方题库不可用 Provider：

- `LanJiYinUnavailableProvider`
- `ExternalQuestionBankUnavailableProvider`

严禁爬取、盗用或伪造第三方题库。蓝基因等第三方题库只能在获得正式授权 API 后接入。AI 只负责讲解题目、分析错因、推荐复习知识点和总结考点，不作为权威题源。

## 文件解析模块说明

文件解析 Provider 位于：

```txt
/lib/file-parser/provider.ts
```

V1.7 已接入真实文本解析：

- PDF：`pdf-parse`
- DOCX：`mammoth`
- PPTX：`jszip` 读取 slide XML
- TXT/MD/CSV：原生文本读取
- Excel：`xlsx`

图片 OCR 暂未接入真实 OCR 服务。

## 复习算法说明

复习调度位于：

```txt
/lib/review/scheduler.ts
```

基础间隔：

```txt
第 1 天
第 2 天
第 4 天
第 7 天
第 15 天
第 30 天
```

已实现：

- `getNextReviewDate(stage, masteryLevel)`
- `createReviewPlan(knowledgePoint)`
- `updateReviewAfterResult(task, result)`

后续可替换为 FSRS、Anki 或完整艾宾浩斯算法。

## 数据库 Prisma 说明

Prisma schema 位于：

```txt
/prisma/schema.prisma
```

已包含：

- User
- FileResource
- Conversation
- Message
- KnowledgePoint
- ReviewTask
- EnglishItem
- Question
- UserQuestionRecord
- School
- UserSchoolTarget
- LearningReport

所有用户私有数据均关联 `userId`，并预留 `role`、`createdAt`、`updatedAt`。V2 开始，文件、知识点、复习任务、做题记录、院校目标和报告统计通过 Repository 层读取或写入 PostgreSQL。

## 项目目录说明

```txt
/app                    App Router 页面与 API 路由
/components             页面组件、布局组件、轻量 UI 组件
/components/ai-chat     右侧 AI 助手面板
/data/mock              历史样例数据归档，页面不直接读取
/lib/ai                 DeepSeek AI Provider
/lib/db                 PrismaClient 单例
/repositories           数据访问 Repository 层
/lib/question-bank      题库 Provider
/lib/file-parser        文件解析 Provider
/lib/review             复习调度算法
/lib/knowledge          知识库服务层
/lib/utils              公共工具与友好错误文案
/types                  公共 TypeScript 类型
/prisma                 Prisma 数据模型
```

## 常见报错排查

如果 AI 出问题：
检查 `/lib/ai/provider.ts` 和 `/app/api/ai`

如果题库出问题：
检查 `/lib/question-bank/provider.ts` 和 `/app/api/question-bank`

如果复习计划出问题：
检查 `/lib/review/scheduler.ts`

如果页面显示出问题：
检查 `/components` 对应模块

如果类型报错：
检查 `/types/index.ts`

如果数据库相关出问题：
检查 `/prisma/schema.prisma`

## 后续开发路线

1. 接入真实用户认证。
2. 接入授权题库 Provider，并保留题源与版权边界。
3. 增加图片 OCR、知识点 embedding、向量检索和知识图谱。
4. 引入 FSRS 或 Anki 复习算法。
5. 扩展教师端、班级系统、会员系统和机构端。
6. 打包桌面端、移动端、小程序或机器人入口。
