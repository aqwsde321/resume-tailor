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
    expect((await call("save_resume", { version: "base", resume: { summary: "overwrite" } })).isError).toBe(true);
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
