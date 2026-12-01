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
const { ResumeSchema, CompanySchema, IntroSchema } = await load.import("@/shared/lib/schemas");
const text = z.string().trim().min(1);
export const evidenceSchema = z.object({
  target: text,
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

export function mergeDocument(previous, patch) {
  const { resume, company, evidence = [] } = patchSchema.parse(patch);
  const carried = [...(previous.evidence ?? []), ...evidence];
  return documentSchema.parse({ resume: { ...previous.resume, ...resume }, company: company ?? previous.company, ...(carried.length && { evidence: carried }) });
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
