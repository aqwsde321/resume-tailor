import { randomUUID } from "node:crypto";
import { link, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { z } from "zod";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const load = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") } });
const { ResumeSchema, CompanySchema, IntroSchema } = await load.import("@/shared/lib/schemas");
export const documentSchema = z.object({ resume: ResumeSchema, company: CompanySchema.optional() }).strict();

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

export async function renderDocument(document) {
  const { buildResumePdf } = await load.import("@/server/pdf/build");
  return buildResumePdf(document.resume, IntroSchema.parse({}), document.company ?? CompanySchema.parse({}));
}
