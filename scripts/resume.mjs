import { readFile } from "node:fs/promises";
import path from "node:path";
import { firstPage, pdfOptions, documentSchema, load, publish, renderDocument } from "./resume-files.mjs";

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
  if (command === "pdf-options" && !input) {
    console.log(JSON.stringify(pdfOptions, null, 2));
    return;
  }
  if (input && output && ((command === "save" && !extra.length) || (command === "pdf" && extra.length <= 3))) {
    const document = documentSchema.parse(JSON.parse(await readFile(input, "utf8")));
    if (command === "pdf") {
      const [templateId, themeId, customAccentHex] = extra;
      await publish(output, await renderDocument(document, { templateId, themeId, customAccentHex }));
      const preview = path.resolve(output).replace(/\.pdf$/i, "") + ".png";
      try {
        await publish(preview, await firstPage(output));
        console.log(preview);
      } catch (error) {
        console.error("PDF를 저장했지만 첫 페이지 PNG 생성에 실패했습니다.", error.message);
      }
    } else {
      await publish(output, JSON.stringify(document, null, 2) + "\n");
    }
    console.log(path.resolve(output));
    return;
  }
  throw new Error("사용법: npm run resume -- extract <이력서 파일> | job <공고 URL> | save <초안.json> <새 버전.json> | pdf-options | pdf <승인본.json> <새 파일.pdf> [양식 색상 [#RRGGBB]]");
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
