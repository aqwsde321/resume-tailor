import { randomUUID } from "node:crypto";
import { link, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { z } from "zod";

const root = fileURLToPath(new URL("../", import.meta.url));
const load = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") } });
const { ResumeSchema, CompanySchema, IntroSchema } = await load.import("@/shared/lib/schemas");
const documentSchema = z.object({ resume: ResumeSchema, company: CompanySchema.optional() }).strict();

async function publish(filename, data) {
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

async function main([command, input, output, ...extra]) {
  if (command === "extract" && input && !output) {
    const { extractUploadedSource } = await load.import("@/server/source-extraction");
    const result = await extractUploadedSource({ name: input, buffer: await readFile(input) });
    for (const warning of result.warnings) console.error(warning);
    console.log(result.text);
    return;
  }
  if (command === "job" && input && !output) {
    const { fetchCompanyPage } = await load.import("@/server/company-url-fetch");
    console.log(JSON.stringify(await fetchCompanyPage(input), null, 2));
    return;
  }
  if (["save", "pdf"].includes(command) && input && output && !extra.length) {
    const document = documentSchema.parse(JSON.parse(await readFile(input, "utf8")));
    if (command === "pdf") {
      const { buildResumePdf } = await load.import("@/server/pdf/build");
      const pdf = await buildResumePdf(document.resume, IntroSchema.parse({}), document.company ?? CompanySchema.parse({}));
      await publish(output, pdf);
    } else {
      await publish(output, JSON.stringify(document, null, 2) + "\n");
    }
    console.log(path.resolve(output));
    return;
  }
  throw new Error("사용법: npm run resume -- extract <이력서 파일> | job <공고 URL> | save <초안.json> <새 버전.json> | pdf <승인본.json> <새 파일.pdf>");
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
