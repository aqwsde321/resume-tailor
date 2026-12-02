import { inspectTailoringClaims } from "@/entities/resume/model/tailoring-claim-warnings";
import type { Resume } from "@/shared/lib/types";
import type { TailoringCase } from "../fixtures/resume-editor-cases";

export type TailoredEvidence = { claim: string; source: string; answer: string; requirement: string };

export type TailoredSummary = {
  firstSentence: string;
  summary: string;
  evidence: TailoredEvidence[];
  missingFacts: string[];
};

export type TailoredProjectEdit = {
  target: string;
  after: string;
  evidence: TailoredEvidence[];
  missingFacts: string[];
};

const evidenceOutputSchema = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["claim", "source", "answer", "requirement"],
    properties: { claim: { type: "string" }, source: { type: "string" }, answer: { type: "string" }, requirement: { type: "string" } },
  },
} as const;

export const tailoredSummaryOutputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["firstSentence", "summary", "evidence", "missingFacts"],
  properties: {
    firstSentence: { type: "string" },
    summary: { type: "string" },
    evidence: evidenceOutputSchema,
    missingFacts: { type: "array", items: { type: "string" } },
  },
} as const;

export const tailoredProjectEditOutputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["target", "after", "evidence", "missingFacts"],
  properties: {
    target: { type: "string" },
    after: { type: "string" },
    evidence: evidenceOutputSchema,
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

const technologiesOf = (resume: Resume) => [...resume.techStack, ...resume.projects.flatMap(project => project.techStack)];

function claimFailures(text: string, basis: string[], technologies: string[]) {
  const warnings = inspectTailoringClaims(text, basis, technologies);
  return [
    ...warnings.numbers.map(value => `unsupported-number:${value}`),
    ...warnings.technologies.map(value => `unsupported-technology:${value}`),
  ];
}

// 정성 성과도 확인된 문구의 재사용 범위까지 자동 통과시킨다.
// 표현을 바꾼 성과는 사람이 의미를 대조하도록 실패로 남긴다.
function achievementFailures(text: string, basis: string[]) {
  return text.split(/[,.。!?，]/)
    .filter(clause => /(향상|개선|증가|감소|단축|절감|높였|줄였|낮췄|최적화)/.test(clause)
      && !basis.some(item => normalize(item).includes(normalize(clause))))
    .map(clause => `unsupported-achievement:${clause.includes("매출") ? "매출" : normalize(clause)}`);
}

// 인용한 원문·답변·공고 요건이 실제로 있는지 확인하고, 확인된 인용만 근거로 돌려준다.
function checkEvidence(evidence: TailoredEvidence[], fixture: TailoringCase, sourceTexts: string[], technologies: string[], sourceMissing: string) {
  const failures: string[] = [];
  const basis: string[] = [];
  if (evidence.length === 0) failures.push("evidence-empty");
  const answers = fixture.answers.map(({ answer }) => normalize(answer));
  const requirements = collectText([fixture.company.requirements, fixture.company.preferredSkills, fixture.company.jobDescription]);
  for (const item of evidence) {
    const itemBasis: string[] = [];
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
      if (!sourceTexts.some((text) => text.includes(quote))) failures.push(`${sourceMissing}:${quote}`);
      else itemBasis.push(quote);
    }
    if (answer && !answers.some((known) => known.includes(answer))) failures.push(`evidence-answer-not-found:${answer}`);
    else if (answer) itemBasis.push(answer);
    failures.push(...claimFailures(item.claim, itemBasis, technologies));
    basis.push(...itemBasis);
  }
  return { failures, basis };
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
  const technologies = technologiesOf(resume);
  const evidence = checkEvidence(output.evidence, fixture, collectText(resume), technologies, "evidence-source-not-found");
  failures.push(...evidence.failures, ...claimFailures(output.summary, evidence.basis, technologies), ...achievementFailures(output.summary, evidence.basis));
  const uniqueFailures = [...new Set(failures)];
  return { ok: uniqueFailures.length === 0, failures: uniqueFailures };
}

// 프로젝트 문구는 해당 프로젝트의 원문과 확인된 답변만 근거로 인정한다.
export function checkTailoredProjectEdit(output: TailoredProjectEdit, fixture: TailoringCase, resume: Resume) {
  const { target, mustMention } = fixture.projectEdit;
  const match = /^projects\[(\d+)\]\.(description|highlights)$/.exec(target);
  const project = match ? resume.projects[Number(match[1])] : undefined;
  if (!match || !project) throw new Error(`${fixture.name}: 평가할 프로젝트 필드가 없습니다: ${target}`);
  const failures: string[] = [];
  if (output.target !== target) failures.push(`target-mismatch:${target}`);
  const after = normalize(output.after);
  const current = match[2] === "description" ? project.description : project.highlights.join(" / ");
  if (after === normalize(current)) failures.push("unchanged");
  for (const group of mustMention) {
    if (!group.some((phrase) => after.includes(phrase))) failures.push(`missing-requirement:${group.join("|")}`);
  }
  for (const phrase of fixture.forbidden) {
    if (output.after.includes(phrase)) failures.push(`forbidden:${phrase}`);
  }
  const technologies = technologiesOf(resume);
  const evidence = checkEvidence(output.evidence, fixture, collectText(project), technologies, "evidence-source-not-in-project");
  failures.push(
    ...evidence.failures,
    ...claimFailures(output.after, evidence.basis, technologies),
    ...achievementFailures(output.after.replaceAll(" / ", ". "), evidence.basis),
  );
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
