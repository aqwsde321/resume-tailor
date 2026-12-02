import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, expect, it } from "vitest";
import { runSkillJson } from "@/server/codex-client";
import { buildPrompt } from "@/server/codex-prompt";
import { readSkillSource } from "@/server/skills";
import { tailoringBaseResume as resume, tailoringCases, type TailoringCase } from "../fixtures/resume-editor-cases";
import { checkTailoredPair, checkTailoredProjectEdit, checkTailoredSummary, tailoredProjectEditOutputSchema, tailoredSummaryOutputSchema, type TailoredProjectEdit, type TailoredSummary } from "./resume-editor-checks";

// npm test에는 포함되지 않는다. 같은 이력서를 요건이 다른 두 공고에 맞출 때 첫 문장과 프로젝트 문구 품질을 비교한다.
const model = process.env.PROMPT_EVAL_MODEL;
if (!model) throw new Error("PROMPT_EVAL_MODEL에 비교할 모델 버전을 명시하세요.");
const repeats = Number(process.env.PROMPT_EVAL_REPEATS ?? "1");
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error("PROMPT_EVAL_REPEATS는 1~10의 정수여야 합니다.");
const records: Record<string, unknown>[] = [];

const evidenceRule = "evidence에는 주장마다 이력서 원문을 그대로 인용한 source(여러 개면 ' / '로 구분) 또는 사용자 answer, 연결된 공고 요건 requirement를 넣는다. 없는 값은 빈 문자열로 둔다.";
const quoteRule = "requirement는 실제 공고 요건을 그대로 인용한다. 여러 개면 ' / '로 구분한다. source는 JSON 키·배열 표기 없이 문자열 값만 인용한다. answer는 확인된 답변 본문만 그대로 인용한다. 수치·기술과 성과는 해당 claim에 인용한 근거로 확인되어야 한다. 더 확인하면 문장이 강해질 사실은 missingFacts에 적는다.";

function buildInput(fixture: TailoringCase) {
  return [
    "[요청]",
    `첫 문장은 ${fixture.firstSentenceMaxLength ?? 130}자 이내로 작성한다.`,
    "공고에 맞춘 회사별 버전의 첫 화면 요약 수정안을 만든다. 질문은 이미 끝났으므로 아래 확인된 답변만 사용한다.",
    `firstSentence는 요약의 첫 문장이다. ${evidenceRule}`,
    quoteRule,
    ...buildContext(fixture),
  ].join("\n");
}

function buildProjectEditInput(fixture: TailoringCase) {
  const { target } = fixture.projectEdit;
  return [
    "[요청]",
    `공고에 맞춘 회사별 버전의 ${target} 수정안을 만든다. 질문은 이미 끝났으므로 아래 확인된 답변만 사용한다.`,
    `target에는 ${target}을 그대로 쓴다. after는 저장할 문구이고 highlights는 항목마다 ' / '로 구분한다. 근거는 이 프로젝트의 원문과 확인된 답변만 사용한다. ${evidenceRule}`,
    quoteRule,
    ...buildContext(fixture),
  ].join("\n");
}

function buildContext(fixture: TailoringCase) {
  return [
    "",
    "[이력서 JSON]",
    JSON.stringify(resume),
    "",
    "[공고 JSON]",
    JSON.stringify(fixture.company),
    "",
    "[확인된 사용자 답변]",
    ...fixture.answers.map(({ question, answer }) => `Q: ${question}\nA: ${answer}`),
  ];
}

const failuresOf = (repetition: number, task: string) => records
  .filter((record) => record.repetition === repetition && record.task === task)
  .flatMap((record) => (record.failures as string[]).map((code) => `${record.name}:${code}`));

for (let repetition = 1; repetition <= repeats; repetition++) {
  it(`two jobs produce distinct grounded first sentences #${repetition}`, async () => {
    const source = await readSkillSource("resume-editor");
    const outputs: TailoredSummary[] = [];
    for (const fixture of tailoringCases) {
      const inputText = buildInput(fixture);
      const metadata = { name: fixture.name, repetition, model, skillSha256: source.sha256, promptSha256: createHash("sha256").update(buildPrompt(source.markdown, inputText)).digest("hex") };
      const output = await runSkillJson<TailoredSummary>({ skillName: "resume-editor", inputText, outputSchema: tailoredSummaryOutputSchema, model, modelReasoningEffort: "medium" });
      outputs.push(output);
      records.push({ ...metadata, task: "summary", output, ...checkTailoredSummary(output, fixture, resume) });
    }
    const pair = checkTailoredPair(outputs[0]!, outputs[1]!);
    records.push({ name: "pair", repetition, task: "summary", ...pair });
    expect(failuresOf(repetition, "summary")).toEqual([]);
  });

  it(`project edits stay within the target project's confirmed facts #${repetition}`, async () => {
    const source = await readSkillSource("resume-editor");
    for (const fixture of tailoringCases) {
      const inputText = buildProjectEditInput(fixture);
      const metadata = { name: fixture.name, repetition, model, skillSha256: source.sha256, promptSha256: createHash("sha256").update(buildPrompt(source.markdown, inputText)).digest("hex") };
      const output = await runSkillJson<TailoredProjectEdit>({ skillName: "resume-editor", inputText, outputSchema: tailoredProjectEditOutputSchema, model, modelReasoningEffort: "medium" });
      records.push({ ...metadata, task: "project", output, ...checkTailoredProjectEdit(output, fixture, resume) });
    }
    expect(failuresOf(repetition, "project")).toEqual([]);
  });
}

afterAll(async () => {
  const directory = path.join(process.cwd(), "output/prompt-evals");
  await fs.mkdir(directory, { recursive: true });
  const reportPath = path.join(directory, `resume-editor-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await fs.writeFile(reportPath, JSON.stringify({ createdAt: new Date().toISOString(), model, records }, null, 2));
  console.info(`Prompt evaluation report: ${reportPath}`);
});
