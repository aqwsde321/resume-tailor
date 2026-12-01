import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { link, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { z } from "zod";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const load = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") } });
export const dataDir = path.resolve(process.env.RESUME_DATA_DIR || path.join(root, "private-data"));
const { ResumeSchema, CompanySchema, IntroSchema } = await load.import("@/shared/lib/schemas");
const text = z.string().trim().min(1);
export const evidenceSchema = z.object({
  target: text,
  project: z.object({ name: z.string(), company: z.string(), period: z.string() }).strict().optional(),
  targetStatus: z.literal("detached").optional(),
  before: z.string().optional(),
  after: text,
  source: text.optional(),
  requirement: text.optional(),
  question: text.optional(),
  answer: text.optional(),
}).strict().refine(item => item.source || item.answer, "수정안마다 원본 문장이나 사용자 답변 근거가 필요합니다.");
export const documentSchema = z.object({
  resume: ResumeSchema,
  company: CompanySchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
}).strict();
export const patchFields = {
  resume: z.record(z.string(), z.unknown()).default({}),
  company: CompanySchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
};
const patchSchema = z.object(patchFields).strict();

// "projects[1]"처럼 지정한 배열 항목은 기존 항목 위에 바꾼 필드만 덮어쓴다.
function mergeResume(previous = {}, changes) {
  const next = { ...previous };
  for (const [key, value] of Object.entries(changes)) {
    const item = /^(\w+)\[(\d+)\]$/.exec(key);
    if (!item) {
      next[key] = value;
      continue;
    }
    const [, field, position] = item;
    const index = Number(position);
    if (!Array.isArray(next[field]) || index >= next[field].length) throw new Error(`${key}: 수정할 기존 항목이 없습니다.`);
    const list = [...next[field]];
    const isObject = target => target && typeof target === "object" && !Array.isArray(target);
    list[index] = isObject(list[index]) && isObject(value) ? { ...list[index], ...value } : value;
    next[field] = list;
  }
  return next;
}

const projectIdentity = ({ name, company = "", period = "" }) => ({ name, company, period });
const sameProject = (left, right) => JSON.stringify(projectIdentity(left)) === JSON.stringify(projectIdentity(right));

function locateEvidence(item, sourceResume, nextResume, changes) {
  const match = /^projects\[(\d+)\](.*)$/.exec(item.target);
  if (!match) return item;
  const originalIndex = Number(match[1]);
  const project = item.project ?? sourceResume?.projects?.[originalIndex];
  if (!project) throw new Error(`${item.target}: 근거를 연결할 원본 프로젝트가 없습니다.`);
  let anchor = projectIdentity(project);
  // 항목 부분 수정으로 이름·회사·기간을 바꾼 경우에는 동일 항목의 새 식별 정보를 따른다.
  if (!Object.hasOwn(changes, "projects") && Object.hasOwn(changes, `projects[${originalIndex}]`)
    && sameProject(sourceResume?.projects?.[originalIndex] ?? anchor, anchor)) {
    anchor = projectIdentity(nextResume.projects[originalIndex]);
  }
  const matches = nextResume.projects.flatMap((candidate, index) => sameProject(candidate, anchor) ? [index] : []);
  const rest = { ...item };
  delete rest.targetStatus;
  if (matches.length !== 1) return { ...rest, project: anchor, targetStatus: "detached" };
  return { ...rest, project: anchor, target: `projects[${matches[0]}]${match[2]}` };
}

export function mergeDocument(previous, patch) {
  const { resume, company, evidence = [] } = patchSchema.parse(patch);
  const next = documentSchema.parse({ resume: mergeResume(previous.resume, resume), company: company ?? previous.company });
  const carried = [
    ...(previous.evidence ?? []).map(item => locateEvidence(item, previous.resume, next.resume, resume)),
    ...evidence.map(item => locateEvidence(item, next.resume, next.resume, {})),
  ];
  return { ...next, ...(carried.length && { evidence: carried }) };
}

export async function readMaster() {
  const { createWorkspaceStore } = await load.import("@/server/workspace-store");
  const resume = (await createWorkspaceStore(path.join(dataDir, "workspace")).read()).master?.resume;
  if (!resume) throw new Error("저장된 공통 이력서가 없습니다.");
  return { resume };
}

export async function publish(filename, data) {
  const directory = path.dirname(filename);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temp = path.join(directory, randomUUID() + ".tmp");
  try {
    await writeFile(temp, data, { flag: "wx", mode: 0o600 });
    await link(temp, filename);
  } finally {
    await rm(temp, { force: true });
  }
}

const { PDF_TEMPLATE_IDS, PDF_TEMPLATE_OPTIONS } = await load.import("@/entities/pdf/model/templates");
const { PDF_THEME_IDS, PDF_THEME_OPTIONS } = await load.import("@/entities/pdf/model/themes");
export const pdfOptions = { templates: PDF_TEMPLATE_OPTIONS, themes: PDF_THEME_OPTIONS, custom: "#RRGGBB" };
export const designFields = {
  templateId: z.enum(PDF_TEMPLATE_IDS).optional(),
  themeId: z.enum(PDF_THEME_IDS).optional(),
  customAccentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
};
const designSchema = z.object(designFields).refine(
  design => (design.themeId === "custom") === Boolean(design.customAccentHex),
  "사용자 지정 색상은 custom 테마와 #RRGGBB 값을 함께 지정하세요.",
);

export async function firstPage(filename) {
  const { stdout } = await promisify(execFile)("pdftoppm", ["-f", "1", "-l", "1", "-singlefile", "-scale-to", "1200", "-png", path.resolve(filename)], { encoding: "buffer", maxBuffer: 12 * 1024 * 1024 });
  return stdout;
}

export async function renderDocument(document, design = {}) {
  const { templateId, themeId, customAccentHex } = designSchema.parse(design);
  const { buildResumePdf } = await load.import("@/server/pdf/build");
  return buildResumePdf(document.resume, IntroSchema.parse({}), document.company ?? CompanySchema.parse({}), templateId, themeId, customAccentHex);
}
