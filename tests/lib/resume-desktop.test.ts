import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";
import { newTextDocument } from "@/entities/workspace/model/operations";
import { createEmptyWorkspace } from "@/entities/workspace/model/workspace";
import { createWorkspaceStore } from "@/server/workspace-store";
import { ResumeSchema } from "@/shared/lib/schemas";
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
    await expect(cli("save", input, base)).rejects.toThrow(`같은 이름의 파일이 이미 있어 기존 파일을 보존했습니다: ${base}`);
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

it("saves only changed fields on top of a previous version and carries its evidence", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-patch-"));
  try {
    const resume = createPdfResumeFixture({ pdfProfileImageDataUrl: "data:image/png;base64,AAAA" });
    const earlier = { target: "summary", after: resume.summary, source: "원본 요약" };
    const base = path.join(dir, "base.json");
    await writeFile(base, JSON.stringify({ resume, company: { companyName: "AINJOB" }, evidence: [earlier] }));
    const patch = path.join(dir, "patch.json");
    const added = { target: "summary", before: resume.summary, after: "상태 전이 설계", question: "어떤 상태를 거쳤나요?", answer: "접수, 검토, 처리" };
    await writeFile(patch, JSON.stringify({ resume: { summary: "상태 전이 설계" }, evidence: [added] }));
    const next = path.join(dir, "next.json");
    await cli("save", "--from", base, patch, next);
    const saved = JSON.parse(await readFile(next, "utf8"));
    expect(saved.resume).toEqual({ ...resume, summary: "상태 전이 설계" });
    expect(saved.company.companyName).toBe("AINJOB");
    expect(saved.evidence).toEqual([{ ...earlier, targetStatus: "replaced" }, added]);
    await expect(cli("save", "--from", base, patch, next)).rejects.toThrow();
    await writeFile(patch, JSON.stringify({ resume: { unknownField: "invalid" } }));
    await expect(cli("save", "--from", base, patch, path.join(dir, "invalid.json"))).rejects.toThrow();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("starts from the saved web master and changes one project item without resending other projects", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-master-"));
  try {
    const resume = ResumeSchema.parse(createPdfResumeFixture({ pdfProfileImageDataUrl: "data:image/png;base64,AAAA" }));
    const store = createWorkspaceStore(path.join(dir, "workspace"));
    const master = { id: "11111111-1111-4111-8111-111111111111", version: 1, document: newTextDocument("resume", "원본", "내용"), resume, enrichment: [], updatedAt: new Date().toISOString() };
    await store.save({ ...createEmptyWorkspace(), master }, 0);
    const env = { ...process.env, RESUME_DATA_DIR: dir };
    const save = (...args: string[]) => run(process.execPath, ["scripts/resume.mjs", "save", "--from", ...args], { env });
    const patch = path.join(dir, "patch.json");
    const highlights = [...resume.projects[0].highlights, "상태 전이 구현."];
    await writeFile(patch, JSON.stringify({ resume: { "projects[0]": { highlights } } }));
    const next = path.join(dir, "next.json");
    await save("master", patch, next);
    const saved = JSON.parse(await readFile(next, "utf8"));
    expect(saved.resume.projects).toEqual([{ ...resume.projects[0], highlights }, ...resume.projects.slice(1)]);
    expect(saved.resume.pdfProfileImageDataUrl).toBe(resume.pdfProfileImageDataUrl);
    await writeFile(patch, JSON.stringify({ resume: { [`projects[${resume.projects.length}]`]: { name: "missing" } } }));
    await expect(save("master", patch, path.join(dir, "out-of-range.json"))).rejects.toThrow();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("keeps an existing preview image and says why no new preview was written", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-png-"));
  try {
    const input = path.join(dir, "approved.json");
    await writeFile(input, JSON.stringify({ resume: createPdfResumeFixture() }));
    const preview = path.join(dir, "resume.png");
    await writeFile(preview, "earlier preview");
    const { stdout, stderr } = await cli("pdf", input, path.join(dir, "resume.pdf"));
    expect(stderr).toContain(`같은 이름의 PNG가 이미 있어 미리보기를 저장하지 않았습니다: ${preview}`);
    expect(stderr).not.toContain("생성에 실패");
    expect(stdout.trim()).toBe(path.join(dir, "resume.pdf"));
    expect(await readFile(preview, "utf8")).toBe("earlier preview");
    await expect(cli("pdf", input, path.join(dir, "resume.pdf"))).rejects.toThrow("같은 이름의 파일이 이미 있어 기존 파일을 보존했습니다");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("keeps legacy project evidence attached after reordering, removal and restoration", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-evidence-order-"));
  try {
    const resume = ResumeSchema.parse(createPdfResumeFixture());
    const project = resume.projects[0];
    const other = { ...project, name: "Other project" };
    const base = path.join(dir, "base.json");
    const patch = path.join(dir, "patch.json");
    const reordered = path.join(dir, "reordered.json");
    await writeFile(base, JSON.stringify({
      resume: { ...resume, projects: [project, other] },
      evidence: [{ target: "projects[0].description", after: project.description || "Confirmed description", source: "Original project" }],
    }));
    await writeFile(patch, JSON.stringify({ resume: { projects: [other, project] } }));
    await cli("save", "--from", base, patch, reordered);
    const saved = JSON.parse(await readFile(reordered, "utf8"));
    expect(saved.evidence[0].target).toBe("projects[1].description");
    expect(saved.evidence[0].project).toEqual({ name: project.name, company: project.company ?? "", period: project.period ?? "" });
    await writeFile(patch, JSON.stringify({ resume: { projects: [other] } }));
    const removed = path.join(dir, "removed.json");
    await cli("save", "--from", reordered, patch, removed);
    const detached = JSON.parse(await readFile(removed, "utf8"));
    expect(detached.evidence[0].targetStatus).toBe("detached");
    await writeFile(patch, JSON.stringify({ resume: { projects: [project, other] } }));
    const restored = path.join(dir, "restored.json");
    await cli("save", "--from", removed, patch, restored);
    const final = JSON.parse(await readFile(restored, "utf8"));
    expect(final.evidence[0].target).toBe("projects[0].description");
    expect(final.evidence[0].targetStatus).toBeUndefined();
    await writeFile(patch, JSON.stringify({ resume: { "projects[0]": { name: "Renamed project" } } }));
    const renamed = path.join(dir, "renamed.json");
    await cli("save", "--from", restored, patch, renamed);
    expect(JSON.parse(await readFile(renamed, "utf8")).evidence[0].project.name).toBe("Renamed project");
    await writeFile(patch, JSON.stringify({ resume: { projects: [project, project] } }));
    const ambiguous = path.join(dir, "ambiguous.json");
    await cli("save", "--from", restored, patch, ambiguous);
    expect(JSON.parse(await readFile(ambiguous, "utf8")).evidence[0].targetStatus).toBe("detached");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("keeps experience evidence attached to the same career after reordering, renaming and removal", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-evidence-experience-"));
  try {
    const resume = ResumeSchema.parse(createPdfResumeFixture());
    const career = resume.experience[0];
    const other = { company: "Beta", role: "Backend Engineer", period: "2021.01 - 2022.12", description: "결제 연동을 개발했습니다." };
    const base = path.join(dir, "base.json");
    const patch = path.join(dir, "patch.json");
    await writeFile(base, JSON.stringify({
      resume: { ...resume, experience: [career, other] },
      evidence: [{ target: "experience[0].description", after: career.description, source: "원본 경력" }],
    }));
    await writeFile(patch, JSON.stringify({ resume: { experience: [other, career] } }));
    const reordered = path.join(dir, "reordered.json");
    await cli("save", "--from", base, patch, reordered);
    const sorted = JSON.parse(await readFile(reordered, "utf8")).evidence[0];
    expect(sorted.target).toBe("experience[1].description");
    expect(sorted.experience).toEqual({ company: career.company, role: career.role, period: career.period });
    expect(sorted.targetStatus).toBeUndefined();
    await writeFile(patch, JSON.stringify({ resume: { "experience[1]": { company: "Acme Corp" } } }));
    const renamed = path.join(dir, "renamed.json");
    await cli("save", "--from", reordered, patch, renamed);
    const moved = JSON.parse(await readFile(renamed, "utf8")).evidence[0];
    expect(moved.target).toBe("experience[1].description");
    expect(moved.experience.company).toBe("Acme Corp");
    await writeFile(patch, JSON.stringify({ resume: { experience: [other] } }));
    const removed = path.join(dir, "removed.json");
    await cli("save", "--from", renamed, patch, removed);
    expect(JSON.parse(await readFile(removed, "utf8")).evidence[0].targetStatus).toBe("detached");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);

it("marks carried evidence as replaced while its approved wording is not in the saved field", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "resume-evidence-replaced-"));
  try {
    const resume = ResumeSchema.parse(createPdfResumeFixture());
    const summary = { target: "summary", after: resume.summary, source: "원본 요약" };
    const highlight = { target: "projects[0].highlights", after: resume.projects[0].highlights[0], source: "원본 하이라이트" };
    const base = path.join(dir, "base.json");
    const patch = path.join(dir, "patch.json");
    await writeFile(base, JSON.stringify({ resume, evidence: [summary, highlight] }));
    const added = { target: "summary", before: resume.summary, after: "상태 전이 설계", answer: "접수, 검토, 처리" };
    const highlights = [...resume.projects[0].highlights, "상태 전이 구현."];
    await writeFile(patch, JSON.stringify({ resume: { summary: added.after, "projects[0]": { highlights } }, evidence: [added] }));
    const changed = path.join(dir, "changed.json");
    await cli("save", "--from", base, patch, changed);
    const [oldSummary, kept, current] = JSON.parse(await readFile(changed, "utf8")).evidence;
    expect(oldSummary).toEqual({ ...summary, targetStatus: "replaced" });
    expect(kept).toMatchObject(highlight);
    expect(kept.targetStatus).toBeUndefined();
    expect(current).toEqual(added);
    await writeFile(patch, JSON.stringify({ resume: { summary: resume.summary } }));
    const restored = path.join(dir, "restored.json");
    await cli("save", "--from", changed, patch, restored);
    const final = JSON.parse(await readFile(restored, "utf8")).evidence;
    expect(final[0]).toEqual(summary);
    expect(final[2]).toEqual({ ...added, targetStatus: "replaced" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
