"use client";

import { useMemo, useState } from "react";
import { Brain, CheckCircle2, Circle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { KnowledgePoint, Question } from "@/types";

export function QuestionBankPage({
  questions = [],
  knowledgePoints = []
}: {
  questions?: Question[];
  knowledgePoints?: KnowledgePoint[];
}) {
  const [subject, setSubject] = useState("全部");
  const [chapter, setChapter] = useState("全部");
  const [difficulty, setDifficulty] = useState("全部");
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState(questions[0]?.id);
  const [selectedAnswer, setSelectedAnswer] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [aiExplanation, setAiExplanation] = useState("");

  const subjects = Array.from(new Set(questions.map((question) => question.subject)));
  const chapters = Array.from(new Set(questions.filter((question) => subject === "全部" || question.subject === subject).map((question) => question.chapter)));
  const filteredQuestions = useMemo(
    () =>
      questions.filter((question) => {
        const subjectMatch = subject === "全部" || question.subject === subject;
        const chapterMatch = chapter === "全部" || question.chapter === chapter;
        const difficultyMatch = difficulty === "全部" || question.difficulty === difficulty;
        const keywordMatch = !keyword || question.stem.includes(keyword) || question.chapter.includes(keyword);
        return subjectMatch && chapterMatch && difficultyMatch && keywordMatch;
      }),
    [chapter, difficulty, keyword, questions, subject]
  );
  const selectedQuestion = questions.find((question) => question.id === selectedId) ?? filteredQuestions[0] ?? questions[0];
  const relatedKnowledge = selectedQuestion
    ? knowledgePoints.filter((item) => selectedQuestion.relatedKnowledgePointIds.includes(item.id))
    : [];
  const isCorrect =
    Boolean(selectedQuestion) &&
    submitted &&
    [...selectedAnswer].sort().join(",") === [...selectedQuestion.correctOptionIds].sort().join(",");

  function chooseOption(optionId: string) {
    if (submitted) return;
    setSelectedAnswer([optionId]);
  }

  function switchQuestion(questionId: string) {
    setSelectedId(questionId);
    setSelectedAnswer([]);
    setSubmitted(false);
    setAiExplanation("");
  }

  async function submitAnswer() {
    if (!selectedQuestion || !selectedAnswer.length || submitted) return;

    setSubmitted(true);
    await fetch("/api/question-bank", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: selectedQuestion.id, answer: selectedAnswer })
    });
  }

  return (
    <div>
      <PageHeader
        eyebrow="专业题库"
        title="题源训练与 AI 讲解"
        description="题目来自数据库 Question 表。AI 负责讲解、错因分析和知识点推荐，不作为权威题源。"
      />

      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="题目筛选" subtitle="学科、章节、难度、关键词" />
            <div className="space-y-3">
              <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索章节或题干" />
              <select
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setChapter("全部");
                }}
                className="h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm"
              >
                <option>全部</option>
                {subjects.map((item) => <option key={item}>{item}</option>)}
              </select>
              <select value={chapter} onChange={(event) => setChapter(event.target.value)} className="h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
                <option>全部</option>
                {chapters.map((item) => <option key={item}>{item}</option>)}
              </select>
              <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="h-10 w-full rounded-md border border-white/10 bg-slate-950 px-3 text-sm">
                <option>全部</option>
                <option value="easy">简单</option>
                <option value="medium">中等</option>
                <option value="hard">困难</option>
              </select>
            </div>
          </Card>

          <Card>
            <CardHeader title="题目列表" subtitle={`共 ${filteredQuestions.length} 题`} />
            <div className="space-y-3">
              {filteredQuestions.map((question) => (
                <button
                  key={question.id}
                  onClick={() => switchQuestion(question.id)}
                  className={`w-full rounded-md border p-3 text-left text-sm transition ${
                    selectedQuestion?.id === question.id
                      ? "border-primary/40 bg-primary/10"
                      : "border-white/10 bg-white/5 hover:bg-white/8"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-100">{question.subject} · {question.chapter}</span>
                    <Badge>{question.difficulty}</Badge>
                  </div>
                  <p className="mt-2 line-clamp-2 leading-6 text-slate-400">{question.stem}</p>
                  <p className="mt-2 text-xs text-slate-500">来源：{question.sourceProvider}</p>
                </button>
              ))}
            </div>
          </Card>
        </div>

        {selectedQuestion ? (
          <div className="space-y-4">
            <Card>
              <CardHeader
                title={`${selectedQuestion.subject} · ${selectedQuestion.chapter}`}
                subtitle={`来源：${selectedQuestion.sourceProvider}`}
                action={<Badge tone="amber">{selectedQuestion.difficulty}</Badge>}
              />
              <p className="text-lg leading-8 text-slate-50">{selectedQuestion.stem}</p>
              <div className="mt-5 space-y-3">
                {selectedQuestion.options.map((option) => {
                  const selected = selectedAnswer.includes(option.id);
                  const correct = submitted && selectedQuestion.correctOptionIds.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      onClick={() => chooseOption(option.id)}
                      className={`flex w-full items-start gap-3 rounded-md border p-4 text-left transition ${
                        correct
                          ? "border-primary/45 bg-primary/12"
                          : selected
                            ? "border-secondary/45 bg-secondary/12"
                            : "border-white/10 bg-white/5 hover:bg-white/8"
                      }`}
                    >
                      {selected || correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-primary" /> : <Circle className="mt-0.5 h-5 w-5 text-slate-500" />}
                      <span className="text-sm leading-6 text-slate-200">{option.label}. {option.content}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button onClick={submitAnswer} disabled={!selectedAnswer.length || submitted}>
                  提交答案
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setAiExplanation(`AI 辅助讲解：${selectedQuestion.analysis} 建议复盘相关知识点，并记录本题题眼。`)}
                >
                  <Sparkles className="h-4 w-4" />
                  AI 辅助讲解
                </Button>
              </div>
            </Card>

            {submitted ? (
              <Card>
                <CardHeader title={isCorrect ? "答案正确" : "答案需要复盘"} subtitle={`正确答案：${selectedQuestion.correctOptionIds.join("、")}`} />
                <p className="text-sm leading-6 text-slate-300">{selectedQuestion.analysis}</p>
              </Card>
            ) : null}

            {aiExplanation ? (
              <Card>
                <CardHeader title="AI 讲解" />
                <p className="text-sm leading-6 text-slate-300">{aiExplanation}</p>
              </Card>
            ) : null}

            <Card>
              <CardHeader title={<span className="flex items-center gap-2"><Brain className="h-4 w-4 text-primary" />推荐相关知识点</span>} />
              <div className="grid gap-3 md:grid-cols-2">
                {relatedKnowledge.map((item) => (
                  <div key={item.id} className="rounded-md bg-white/5 p-3">
                    <p className="text-sm font-medium text-slate-100">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{item.subject} · {item.tags.join(" / ")}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
