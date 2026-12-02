import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { dataDir as data, designFields, firstPage, pdfOptions, documentSchema, load, mergeDocument, patchFields, publish, readMaster, renderDocument, root } from "./resume-files.mjs";

process.chdir(root);
const versions = path.join(data, "resumes");
const version = z.string().min(1).max(120).regex(/^[\p{L}\p{N}_-]+$/u).refine(name => name !== "master");
const sourceId = z.union([z.literal("master"), version]);
const text = value => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const instructions = "기본 이력서를 다듬거나 공고 URL·본문의 필수·우대 요건을 분석한다. evidence의 project는 이름·회사·기간, experience는 회사·역할·기간 식별 정보다. targetStatus가 detached면 삭제되었거나 같은 식별 정보의 항목이 여럿이라 위치를 확정할 수 없는 근거이므로 현재 target 위치에 적용하지 않는다. replaced면 이후 버전에서 문구가 바뀐 근거이므로 after를 현재 문구로 보지 않고 질문·답변과 원본 근거만 재사용한다. read_resume의 evidence에 있는 질문·답변을 먼저 재사용하고 원본 프로젝트에서 빠진 사실만 한 번에 하나씩 묻고 답을 기다린다. 기존 문장·수정안·공고 및 경험 근거를 나란히 보여준다. 사용자가 확인한 문구만 근거와 함께 새 버전에 저장한다. PDF 요청 시 list_pdf_options에서 양식과 색상을 안내하고 선택한 디자인으로 render_pdf를 호출한다.";
const server = new McpServer({ name: "resume-tailor", version: "1.0.0" }, { instructions });
const { createWorkspaceStore } = await load.import("@/server/workspace-store");
const workspace = createWorkspaceStore(path.join(data, "workspace"));
async function readResume(source) {
  if (source === "master") return readMaster();
  return documentSchema.parse(JSON.parse(await readFile(path.join(versions, source + ".json"), "utf8")));
}

server.registerTool("list_sources", { description: "저장된 이력서 버전과 공고 이름·ID를 조회합니다.", inputSchema: {} }, async () => {
  const { master, works } = await workspace.read();
  let names;
  try { names = await readdir(versions); }
  catch (error) { if (error.code !== "ENOENT") throw error; names = []; }
  return text({ master: Boolean(master?.resume), versions: names.filter(n => n.endsWith(".json")).map(n => n.slice(0, -5)), jobs: works.map(({ id, title }) => ({ id, title })) });
});
server.registerTool("read_job", { description: "선택한 저장 공고의 요건과 원문을 조회합니다.", inputSchema: { id: z.string() } }, async ({ id }) => {
  const work = (await workspace.read()).works.find(item => item.id === id);
  if (!work) throw new Error("공고를 찾을 수 없습니다.");
  return text({ company: work.company, text: work.document.text });
});
server.registerTool("fetch_job", { description: "공개 채용 URL에서 공고를 읽습니다. 입력한 본문은 대화에서 바로 분석하세요.", inputSchema: { url: z.string().url() } }, async ({ url }) => {
  const { fetchCompanyPage } = await load.import("@/server/company-url-fetch");
  return text(await fetchCompanyPage(url));
});
server.registerTool("read_resume", { description: "사용자가 지정한 버전을 읽습니다. 프로필 이미지 데이터는 응답에서 생략합니다.", inputSchema: { source: sourceId } }, async ({ source }) => {
  const document = await readResume(source);
  delete document.resume.pdfProfileImageDataUrl;
  return text(document);
});
server.registerTool("save_resume", {
  description: "확인받은 문구를 새 버전에 저장합니다. source가 있으면 resume에 변경한 최상위 필드만 전달합니다. 배열의 기존 항목 하나만 고칠 때는 \"projects[1]\": {\"highlights\": [...]}처럼 항목 위치와 바꾼 필드만 전달하고, 항목 추가·삭제 시에는 전체 배열을 전달합니다. 회사별 버전에는 company 전체를 포함합니다. evidence에는 이번에 승인한 수정안마다 target(필드 경로), before, after와 원본 문장(source) 또는 질문·답변(question, answer), 공고 요건(requirement)을 넣습니다. after는 저장하는 문구를 그대로 넣고 배열 항목 여러 개면 \" / \"로 구분합니다. source 버전의 evidence는 자동으로 이어지며, 승인 문구가 더 이상 없는 근거에는 targetStatus: replaced가 붙습니다.",
  inputSchema: { source: sourceId.optional(), version, ...patchFields },
}, async ({ source, version, ...patch }) => {
  const document = mergeDocument(source ? await readResume(source) : {}, patch);
  const filename = path.join(versions, version + ".json");
  await publish(filename, JSON.stringify(document, null, 2) + "\n");
  return text(filename);
});
server.registerTool("list_pdf_options", { description: "이력서 PDF 양식, 기본 색상 및 직접 지정 색상을 조회합니다.", inputSchema: {} }, async () => text(pdfOptions));
server.registerTool("render_pdf", { description: "지정한 이력서 버전의 PDF 경로와 첫 페이지 이미지를 반환합니다.", inputSchema: { version: sourceId, ...designFields } }, async ({ version, ...design }) => {
  const pdf = await renderDocument(await readResume(version), design);
  const filename = path.join(data, "pdf", version + "-" + randomUUID() + ".pdf");
  await publish(filename, pdf);
  const result = text(filename);
  try {
    const stdout = await firstPage(filename);
    result.content.push({ type: "image", mimeType: "image/png", data: stdout.toString("base64") });
  } catch {
    result.content.push({ type: "text", text: "PDF를 저장했습니다. 첫 페이지 미리보기에는 Poppler가 필요합니다." });
  }
  return result;
});
await server.connect(new StdioServerTransport());
