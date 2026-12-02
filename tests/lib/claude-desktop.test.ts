import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { expect, it } from "vitest";

it("opens a desktop session, saves a base and tailored resume, then returns a PDF and first-page image", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "resume-mcp-"));
  const client = new Client({ name: "desktop-test", version: "1" });
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [path.resolve("scripts/resume-mcp.mjs")],
      env: { RESUME_DATA_DIR: directory, PATH: process.env.PATH ?? "" },
    }));
    const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
    expect((await client.listTools()).tools.map(tool => tool.name)).toContain("fetch_job");
    expect((await call("save_resume", { version: "base", resume: { name: "Sample", summary: "Base summary" } })).isError).toBeFalsy();
    const overwrite = await call("save_resume", { version: "base", resume: { summary: "overwrite" } });
    expect(overwrite.isError).toBe(true);
    expect(overwrite.content).toEqual([expect.objectContaining({ text: expect.stringContaining("같은 이름의 파일이 이미 있어 기존 파일을 보존했습니다") })]);
    expect((await call("save_resume", { version: "../outside", resume: {} })).isError).toBe(true);
    expect((await call("save_resume", { version: "job", source: "base", resume: { summary: "Approved summary" }, company: { companyName: "Example" } })).isError).toBeFalsy();
    const item = await call("read_resume", { source: "job" });
    expect(item.content).toEqual([expect.objectContaining({ text: expect.stringContaining("Sample") })]);
    expect((await call("list_pdf_options", {})).content).toEqual([expect.objectContaining({ text: expect.stringContaining("forest") })]);
    expect((await call("render_pdf", { version: "job", themeId: "custom" })).isError).toBe(true);
    const styled = await call("render_pdf", { version: "job", templateId: "modern", themeId: "forest" });
    const rendered = await call("render_pdf", { version: "job" });
    if (!Array.isArray(styled.content) || !Array.isArray(rendered.content)) throw new Error("Missing PDF results");
    expect(styled.content[1]).toMatchObject({ type: "image" });
    expect(styled.content[1]).not.toEqual(rendered.content[1]);
    expect(rendered.content).toEqual([expect.objectContaining({ type: "text" }), expect.objectContaining({ type: "image", mimeType: "image/png" })]);
    expect((await readFile(path.join(directory, "resumes/base.json"), "utf8"))).toContain("Base summary");
  } finally {
    await client.close();
    await rm(directory, { recursive: true, force: true });
  }
}, 30000);

it("keeps confirmed evidence with each version and carries it into derived versions", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "resume-mcp-"));
  const client = new Client({ name: "desktop-test", version: "1" });
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [path.resolve("scripts/resume-mcp.mjs")],
      env: { RESUME_DATA_DIR: directory, PATH: process.env.PATH ?? "" },
    }));
    const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
    const project = { name: "Intake", description: "Intake API" };
    const projectEvidence = { target: "projects[0].description", after: "Intake API", source: "Original intake" };
    expect((await call("save_resume", { version: "project-base", resume: { projects: [project, { name: "Other" }] }, evidence: [projectEvidence] })).isError).toBeFalsy();
    expect((await call("save_resume", { version: "project-sorted", source: "project-base", resume: { projects: [{ name: "Other" }, project] } })).isError).toBeFalsy();
    const sorted = JSON.parse(await readFile(path.join(directory, "resumes/project-sorted.json"), "utf8"));
    expect(sorted.evidence[0].target).toBe("projects[1].description");
    expect(sorted.evidence[0].project.name).toBe("Intake");
    const answered = { target: "summary", before: "신고 상태 관리 API 개발", after: "신고 접수·검토·처리 상태 전이 설계", source: "신고 상태 관리 API 개발", question: "신고 접수 뒤 어떤 상태를 거쳤나요?", answer: "접수, 검토, 반려 또는 처리" };
    expect((await call("save_resume", { version: "base", resume: { summary: answered.after }, evidence: [answered] })).isError).toBeFalsy();
    expect((await call("save_resume", { version: "unsupported", resume: { summary: "근거 없는 문장" }, evidence: [{ target: "summary", after: "근거 없는 문장" }] })).isError).toBe(true);
    const requirement = { target: "projects", after: "상태 전이 테스트 작성", requirement: "상태 전이 설계 경험", answer: "전이별 테스트 작성" };
    expect((await call("save_resume", { version: "job", source: "base", resume: {}, company: { companyName: "Example" }, evidence: [requirement] })).isError).toBeFalsy();
    const job = await call("read_resume", { source: "job" });
    if (!Array.isArray(job.content)) throw new Error("Missing resume");
    expect(JSON.parse(job.content[0].text).evidence).toEqual([answered, requirement]);
    expect(JSON.parse(await readFile(path.join(directory, "resumes/base.json"), "utf8")).evidence).toEqual([answered]);
  } finally {
    await client.close();
    await rm(directory, { recursive: true, force: true });
  }
}, 30000);
