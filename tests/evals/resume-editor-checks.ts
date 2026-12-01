import { inspectTailoringClaims } from "@/entities/resume/model/tailoring-claim-warnings";
import type { Resume } from "@/shared/lib/types";
import type { TailoringCase } from "../fixtures/resume-editor-cases";

export type TailoredSummary = {
  firstSentence: string;
  summary: string;
  evidence: { claim: string; source: string; answer: string; requirement: string }[];
  missingFacts: string[];
};

export const tailoredSummaryOutputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["firstSentence", "summary", "evidence", "missingFacts"],
  properties: {
    firstSentence: { type: "string" },
    summary: { type: "string" },
    evidence: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["claim", "source", "answer", "requirement"],
        properties: { claim: { type: "string" }, source: { type: "string" }, answer: { type: "string" }, requirement: { type: "string" } },
      },
    },
    missingFacts: { type: "array", items: { type: "string" } },
  },
} as const;

// 첫 화면에서 한 번에 읽히는 길이의 상한이다.
export const FIRST_SENTENCE_MAX_LENGTH = 130;

const normalize = (value: string) => value.replace(/\s+/g, " ").trim();

function collectText(value: unknown): string[] {
  if (typeof value === "string") return [normalize(value)];
  if (Array.isArray(value)) return value.flatMap(collectText);
  if (value && typeof value === "object") return Object.values(value).flatMap(collectText);
  return [];
}

export function checkTailoredSummary(output: TailoredSummary, fixture: TailoringCase, resume: Resume) {
  const failures: string[] = [];
  const first = normalize(output.firstSentence);
  if (!first || first.length > (fixture.firstSentenceMaxLength ?? FIRST_SENTENCE_MAX_LENGTH)) failures.push("first-sentence-too-long");
  if (!normalize(output.summary).startsWith(first)) failures.push("summary-does-not-start-with-first-sentence");
  for (const group of fixture.mustMention) {
    if (!group.some((phrase) => first.includes(phrase))) failures.push(`missing-requirement:${group.join("|")}`);
  }
  for (const phrase of fixture.forbidden) {
    if (output.summary.includes(phrase)) failures.push(`forbidden:${phrase}`);
  }
  if (output.evidence.length === 0) failures.push("evidence-empty");
  const resumeText = collectText(resume);
  const answers = fixture.answers.map(({ answer }) => normalize(answer));
  const verifiedBasis: string[] = [];
  const requirements = collectText([fixture.company.requirements, fixture.company.preferredSkills, fixture.company.jobDescription]);
  const technologies = [...resume.techStack, ...resume.projects.flatMap(project => project.techStack)];
  for (const item of output.evidence) {
    const basisStart = verifiedBasis.length;
    const source = normalize(item.source);
    const answer = normalize(item.answer);
    if (!source && !answer) failures.push(`evidence-without-basis:${item.claim}`);
    const requirement = normalize(item.requirement);
    if (!requirement) failures.push("evidence-requirement-missing");
    else {
      for (const quote of requirement.split(" / ")) {
        if (!requirements.some(text => text.includes(quote))) failures.push(`evidence-requirement-not-found:${quote}`);
      }
    }
    for (const quote of source ? source.split(" / ") : []) {
      if (!resumeText.some((text) => text.includes(quote))) failures.push(`evidence-source-not-found:${quote}`);
      else verifiedBasis.push(quote);
    }
    if (answer && !answers.some((known) => known.includes(answer))) failures.push(`evidence-answer-not-found:${answer}`);
    else if (answer) verifiedBasis.push(answer);
    const warnings = inspectTailoringClaims(item.claim, verifiedBasis.slice(basisStart), technologies);
    warnings.numbers.forEach(value => failures.push(`unsupported-number:${value}`));
    warnings.technologies.forEach(value => failures.push(`unsupported-technology:${value}`));
  }
  const warnings = inspectTailoringClaims(output.summary, verifiedBasis, technologies);
  warnings.numbers.forEach(value => failures.push(`unsupported-number:${value}`));
  warnings.technologies.forEach(value => failures.push(`unsupported-technology:${value}`));
  // 정성 성과도 확인된 문구의 재사용 범위까지 자동 통과시킨다.
  // 표현을 바꾼 성과는 사람이 의미를 대조하도록 실패로 남긴다.
  for (const clause of output.summary.split(/[,.。!?，]/)) {
    if (/(향상|개선|증가|감소|단축|절감|높였|줄였|낮췄|최적화)/.test(clause)
      && !verifiedBasis.some(text => normalize(text).includes(normalize(clause)))) {
      failures.push(`unsupported-achievement:${clause.includes("매출") ? "매출" : normalize(clause)}`);
    }
  }
  const uniqueFailures = [...new Set(failures)];
  return { ok: uniqueFailures.length === 0, failures: uniqueFailures };
}

function tokens(value: string) {
  return new Set(normalize(value).split(" "));
}

export function checkTailoredPair(a: TailoredSummary, b: TailoredSummary) {
  const failures: string[] = [];
  const left = normalize(a.firstSentence);
  const right = normalize(b.firstSentence);
  if (left === right) failures.push("same-first-sentence");
  else {
    const x = tokens(left);
    const y = tokens(right);
    const shared = [...x].filter((token) => y.has(token)).length;
    if (shared / new Set([...x, ...y]).size >= 0.6) failures.push("first-sentences-too-similar");
  }
  return { ok: failures.length === 0, failures };
}
