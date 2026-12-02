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
  experience: z.object({ company: z.string(), role: z.string(), period: z.string() }).strict().optional(),
  targetStatus: z.enum(["detached", "replaced"]).optional(),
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

// 순서가 바뀌는 배열 항목은 evidence에 저장한 식별 정보로 다시 찾는다.
const anchors = {
  projects: { key: "project", identify: ({ name, company = "", period = "" }) => ({ name, company, period }) },
  experience: { key: "experience", identify: ({ company, role, period }) => ({ company, role, period }) },
};

function locateEvidence(item, sourceResume, nextResume, changes) {
  const rest = { ...item };
  delete rest.targetStatus;
  const match = /^(\w+)\[(\d+)\](.*)$/.exec(item.target);
  const kind = match && Object.hasOwn(anchors, match[1]) && anchors[match[1]];
  if (!kind) return rest;
  const [, field, position, suffix] = match;
  const originalIndex = Number(position);
  const original = sourceResume?.[field]?.[originalIndex];
  if (!item[kind.key] && !original) throw new Error(`${item.target}: 근거를 연결할 원본 항목이 없습니다.`);
  const same = (left, right) => JSON.stringify(kind.identify(left)) === JSON.stringify(kind.identify(right));
  let anchor = kind.identify(item[kind.key] ?? original);
  // 항목 부분 수정으로 식별 정보를 바꾼 경우에는 동일 항목의 새 식별 정보를 따른다.
  if (!Object.hasOwn(changes, field) && Object.hasOwn(changes, `${field}[${originalIndex}]`) && same(original ?? anchor, anchor)) {
    anchor = kind.identify(nextResume[field][originalIndex]);
  }
  const matches = nextResume[field].flatMap((candidate, index) => same(candidate, anchor) ? [index] : []);
  if (matches.length !== 1) return { ...rest, [kind.key]: anchor, targetStatus: "detached" };
  return { ...rest, [kind.key]: anchor, target: `${field}[${matches[0]}]${suffix}` };
}

const normalize = value => value.replace(/\s+/g, " ").trim();
const texts = value => typeof value === "string" ? [normalize(value)]
  : Array.isArray(value) ? value.flatMap(texts)
    : value && typeof value === "object" ? Object.values(value).flatMap(texts) : [];

function valueAt(resume, target) {
  let value = resume;
  for (const segment of target.split(".")) {
    const [, key, index] = /^(\w+)(?:\[(\d+)\])?$/.exec(segment) ?? [];
    if (!key) return undefined;
    value = value?.[key];
    if (index !== undefined) value = value?.[Number(index)];
  }
  return value;
}

// 이전 버전의 근거는 승인 문구가 현재 필드에 남아 있을 때만 현재 근거로 둔다.
function markReplaced(item, resume) {
  const value = item.targetStatus ? undefined : valueAt(resume, item.target);
  if (value === undefined) return item;
  const current = texts(value);
  const applied = item.after.split(/ \/ |\n/).map(normalize).filter(Boolean)
    .every(piece => current.some(text => text.includes(piece)));
  return applied ? item : { ...item, targetStatus: "replaced" };
}

export function mergeDocument(previous, patch) {
  const { resume, company, evidence = [] } = patchSchema.parse(patch);
  const next = documentSchema.parse({ resume: mergeResume(previous.resume, resume), company: company ?? previous.company });
  const carried = [
    ...(previous.evidence ?? []).map(item => markReplaced(locateEvidence(item, previous.resume, next.resume, resume), next.resume)),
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
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    // 이전 버전을 덮어쓰지 않는다. 호출자가 사유를 구분할 수 있도록 code는 유지한다.
    throw Object.assign(new Error(`같은 이름의 파일이 이미 있어 기존 파일을 보존했습니다: ${path.resolve(filename)} 다른 이름으로 다시 저장하세요.`), { code: "EEXIST" });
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
