import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";
import { createPdfResumeFixture } from "../fixtures/pdf-fixture";

const run = promisify(execFile);
const cli = (...args: string[]) => run(process.execPath, ["scripts/resume.mjs", ...args]);

it("imports source text and saves distinct approved versions without replacing a previous version", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-edit-"));
  try {
    const source = path.join(dir, "original.md");
    await writeFile(source, "신고 접수 API 개발");
    expect((await cli("extract", source)).stdout.trim()).toBe("신고 접수 API 개발");
    const input = path.join(dir, "draft.json");
    const base = path.join(dir, "base.json");
    const resume = createPdfResumeFixture();
    await writeFile(input, JSON.stringify({ resume }));
    await cli("save", input, base);
    const saved = await readFile(base, "utf8");
    await writeFile(input, JSON.stringify({ resume: { ...resume, summary: "Confirmed achievement" }, company: { companyName: "AINJOB" } }));
    await expect(cli("save", input, base)).rejects.toThrow();
    expect(await readFile(base, "utf8")).toBe(saved);
    const company = path.join(dir, "company.json");
    await cli("save", input, company);
    expect(JSON.parse(await readFile(company, "utf8")).resume.summary).toBe("Confirmed achievement");
    const evidence = [{ target: "summary", before: "", after: "Confirmed achievement", question: "What changed?", answer: "Latency halved" }];
    await writeFile(input, JSON.stringify({ resume: { ...resume, summary: "Confirmed achievement" }, evidence }));
    const supported = path.join(dir, "supported.json");
    await cli("save", input, supported);
    expect(JSON.parse(await readFile(supported, "utf8")).evidence).toEqual(evidence);
    await writeFile(input, JSON.stringify({ resume, evidence: [{ target: "summary", after: "Unsupported" }] }));
    await expect(cli("save", input, path.join(dir, "unsupported.json"))).rejects.toThrow();
    await writeFile(input, JSON.stringify({ resume: { unknownField: "invalid" } }));
    await expect(cli("save", input, path.join(dir, "invalid.json"))).rejects.toThrow();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it.each([false, true])("renders the approved summary on page one (company version %s)", async (tailored) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-pdf-"));
  try {
    const input = path.join(dir, "approved.json");
    const pdf = path.join(dir, "resume.pdf");
    const resume = createPdfResumeFixture({ summary: "Approved first page summary" });
    await writeFile(input, JSON.stringify({ resume, ...(tailored && { company: { companyName: "AINJOB" } }) }));
    if (tailored) {
      const catalog = JSON.parse((await cli("pdf-options")).stdout);
      expect(catalog.templates.map((item: { id: string }) => item.id)).toContain("ledger");
      await cli("pdf", input, pdf, "ledger", "custom", "#245B57");
      expect((await readFile(path.join(dir, "resume.png"))).subarray(1, 4).toString()).toBe("PNG");
    } else {
      await cli("pdf", input, pdf);
    }
    const { stdout } = await run("pdftotext", ["-f", "1", "-l", "1", pdf, "-"]);
    expect(stdout).toContain(resume.summary);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
