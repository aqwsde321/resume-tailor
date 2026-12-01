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
  if (!first || first.length > FIRST_SENTENCE_MAX_LENGTH) failures.push("first-sentence-too-long");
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
  for (const item of output.evidence) {
    const source = normalize(item.source);
    const answer = normalize(item.answer);
    if (!source && !answer) failures.push(`evidence-without-basis:${item.claim}`);
    for (const quote of source ? source.split(" / ") : []) {
      if (!resumeText.some((text) => text.includes(quote))) failures.push(`evidence-source-not-found:${quote}`);
    }
    if (answer && !answers.some((known) => known.includes(answer) || answer.includes(known))) failures.push(`evidence-answer-not-found:${answer}`);
  }
  return { ok: failures.length === 0, failures };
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
