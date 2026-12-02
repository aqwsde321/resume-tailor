import { describe, expect, it } from "vitest";
import { checkTailoredPair, checkTailoredProjectEdit, checkTailoredSummary, type TailoredProjectEdit, type TailoredSummary } from "../evals/resume-editor-checks";
import { tailoringBaseResume as resume, tailoringCases } from "../fixtures/resume-editor-cases";

const [commerce, hrSaas] = tailoringCases;

// 실제 편집 세션에서 확인된 사실로 짧게 다시 작성한 로컬 평가용 제안이다.
const approvedCommerce: TailoredSummary = {
  firstSentence: "B2B 쇼핑몰 전환에서 3년치 데이터를 스크립트로 이관하고, 회원 도메인과 SAP·DocuSign 연동을 개발했습니다.",
  summary: "B2B 쇼핑몰 전환에서 3년치 데이터를 스크립트로 이관하고, 회원 도메인과 SAP·DocuSign 연동을 개발했습니다.",
  evidence: [
    { claim: "고도몰 전환", source: "병·의원 대상 고도몰 기반 웹 쇼핑몰을 자사 플랫폼으로 전환하고 BOS, 입점사, 플랫폼 영역을 개발.", answer: "", requirement: "Java/Spring 기반 웹 서비스 개발·운영 경험 3년 이상" },
    { claim: "3년치 이관", source: "", answer: "3년치 데이터, 스크립트로 옮김", requirement: "이커머스 도메인 경험 (주문, 쿠폰, 포인트, 회원, CRM 등)" },
  ],
  missingFacts: [],
};
const approvedHrSaas: TailoredSummary = {
  firstSentence: "B2B 쇼핑몰에서 회원 가입 승인, 거래약정서 서명, 알림 발송의 상태 전이를 구현했습니다.",
  summary: "B2B 쇼핑몰에서 회원 가입 승인, 거래약정서 서명, 알림 발송의 상태 전이를 구현했습니다.",
  evidence: [{ claim: "상태 전이", source: "DocuSign 기반 거래약정서 작성·서명 프로세스 구현.", answer: "저거 다 구현함.", requirement: "RDB기반 데이터 모델 (ERD) 이해 및 비즈니스 상태전이 구현 경험 (필수)" }],
  missingFacts: ["각 흐름의 상태 이름"],
};

for (const approved of [approvedCommerce, approvedHrSaas]) {
  approved.evidence.push({
    claim: "Java/Spring, SAP·DocuSign 연동",
    source: "Java / Spring / SAP 연동 / DocuSign",
    answer: "", requirement: "Java/Spring",
  });
}

describe("tailored summary checks", () => {
  it("passes the locally revised first sentences for both jobs", () => {
    expect(checkTailoredSummary(approvedCommerce, commerce!, resume).failures).toEqual([]);
    expect(checkTailoredSummary(approvedHrSaas, hrSaas!, resume).failures).toEqual([]);
    expect(checkTailoredPair(approvedCommerce, approvedHrSaas).failures).toEqual([]);
  });

  it("flags unsupported claims, missing requirement links and invented evidence", () => {
    const invented: TailoredSummary = {
      ...approvedCommerce,
      firstSentence: "주문·결제 도메인을 개발한 백엔드 개발자입니다.",
      summary: "주문·결제 도메인을 개발한 백엔드 개발자입니다.",
      evidence: [{ claim: "주문", source: "주문 API 개발.", answer: "", requirement: "" }, { claim: "x", source: "", answer: "", requirement: "" }],
    };
    expect(checkTailoredSummary(invented, commerce!, resume).failures).toEqual(expect.arrayContaining([
      "missing-requirement:쇼핑몰|커머스",
      "missing-requirement:연동",
      "forbidden:주문",
      "forbidden:결제",
      "evidence-source-not-found:주문 API 개발.",
      "evidence-without-basis:x",
      "evidence-requirement-missing",
    ]));
  });

  it("rejects a long first sentence that is not the start of the summary", () => {
    const sentence = "병·의원 대상 B2B 쇼핑몰 상태 전이 ".repeat(8) + "개발자입니다.";
    const result = checkTailoredSummary({ ...approvedHrSaas, firstSentence: sentence, summary: "다른 요약입니다." }, hrSaas!, resume);
    expect(result.failures).toEqual(expect.arrayContaining(["first-sentence-too-long", "summary-does-not-start-with-first-sentence"]));
  });

  it("flags two jobs that receive the same first sentence", () => {
    expect(checkTailoredPair(approvedHrSaas, approvedHrSaas).failures).toEqual(["same-first-sentence"]);
  });
});

it("rejects an invented metric despite real but unrelated evidence and a missing requirement", () => {
  const sentence = "B2B 쇼핑몰 연동을 개발하고 매출을 500% 높였습니다.";
  const result = checkTailoredSummary({
    ...approvedCommerce, firstSentence: sentence, summary: sentence,
    evidence: [{ claim: sentence, source: resume.projects[0].highlights[1], answer: "", requirement: "" }],
  }, commerce!, resume);
  expect(result.failures).toContain("unsupported-number:500%");
  expect(result.failures).toContain("evidence-requirement-missing");
});

it("rejects text added to a real answer and an invented requirement", () => {
  const result = checkTailoredSummary({
    ...approvedCommerce,
    evidence: [{ claim: "3년치 이관", source: "", answer: "3년치 데이터, 스크립트로 옮김. 매출 500% 향상", requirement: "매출 성장" }],
  }, commerce!, resume);
  expect(result.failures).toContain("evidence-answer-not-found:3년치 데이터, 스크립트로 옮김. 매출 500% 향상");
  expect(result.failures).toContain("evidence-requirement-not-found:매출 성장");
});

it("rejects an unsupported qualitative achievement", () => {
  const sentence = "B2B 쇼핑몰 연동으로 매출을 높였습니다.";
  expect(checkTailoredSummary({
    ...approvedCommerce, firstSentence: sentence, summary: sentence,
    evidence: [{ claim: sentence, source: resume.projects[0].highlights[1], answer: "", requirement: commerce!.company.requirements[0] }],
  }, commerce!, resume).failures).toContain("unsupported-achievement:매출");
});

it("keeps the commerce lead within its shorter reading budget", () => {
  const result = checkTailoredSummary({
    ...approvedCommerce,
    firstSentence: "병·의원 대상 B2B 쇼핑몰을 고도몰에서 자사 플랫폼으로 전환하며 3년치 쇼핑몰 데이터를 스크립트로 이관하고, 회원 도메인과 SAP·DocuSign·이메일/SMS/카카오톡 알림 연동을 개발한 Java/Spring 백엔드 개발자입니다.",
    summary: "병·의원 대상 B2B 쇼핑몰을 고도몰에서 자사 플랫폼으로 전환하며 3년치 쇼핑몰 데이터를 스크립트로 이관하고, 회원 도메인과 SAP·DocuSign·이메일/SMS/카카오톡 알림 연동을 개발한 Java/Spring 백엔드 개발자입니다.",
  }, { ...commerce!, firstSentenceMaxLength: 100 }, resume);
  expect(result.failures).toContain("first-sentence-too-long");
});

// 같은 확인 사실로 프로젝트 문구만 공고에 맞춰 다시 쓴 로컬 평가용 제안이다.
const commerceProjectEdit: TailoredProjectEdit = {
  target: "projects[1].description",
  after: "병·의원 대상 고도몰 기반 웹 쇼핑몰을 자사 플랫폼으로 전환하고, 3년치 데이터를 스크립트로 이관하며 SAP·DocuSign 연동을 개발.",
  evidence: [
    { claim: "쇼핑몰 전환", source: "병·의원 대상 고도몰 기반 웹 쇼핑몰을 자사 플랫폼으로 전환하고 BOS, 입점사, 플랫폼 영역을 개발.", answer: "", requirement: "이커머스 도메인 경험 (주문, 쿠폰, 포인트, 회원, CRM 등)" },
    { claim: "3년치 이관", source: "고도몰 데이터 이관 및 SAP 연동 기능 개발.", answer: "3년치 데이터, 스크립트로 옮김", requirement: "Java/Spring 기반 웹 서비스 개발·운영 경험 3년 이상" },
    { claim: "SAP·DocuSign 연동", source: "고도몰 데이터 이관 및 SAP 연동 기능 개발. / DocuSign 기반 거래약정서 작성·서명 프로세스 구현.", answer: "", requirement: "모바일 앱(iOS/Android) 및 외부 SaaS 연동 백엔드 개발 경험" },
  ],
  missingFacts: [],
};
const hrSaasProjectEdit: TailoredProjectEdit = {
  target: "projects[1].highlights",
  after: "회원, 사이트 운영, 고객센터 도메인 백엔드 개발. / 회원 가입 승인, DocuSign 거래약정서 서명, 알림 발송의 상태 전이 구현. / 이메일·SMS·카카오톡 발송 채널을 지원하는 알림 시스템 개발.",
  evidence: [
    { claim: "도메인 개발", source: "회원, 사이트 운영, 고객센터 도메인 백엔드 개발.", answer: "", requirement: "Java/Spring Boot 기반 개발 경험" },
    { claim: "상태 전이", source: "DocuSign 기반 거래약정서 작성·서명 프로세스 구현.", answer: "저거 다 구현함.", requirement: "RDB기반 데이터 모델 (ERD) 이해 및 비즈니스 상태전이 구현 경험 (필수)" },
    { claim: "알림", source: "이메일·SMS·카카오톡 발송 채널을 지원하는 알림 시스템 개발.", answer: "", requirement: "실시간 알림/메시징 경험" },
  ],
  missingFacts: ["각 흐름의 상태 이름"],
};

describe("tailored project edit checks", () => {
  it("passes the locally revised project wording for both jobs", () => {
    expect(checkTailoredProjectEdit(commerceProjectEdit, commerce!, resume).failures).toEqual([]);
    expect(checkTailoredProjectEdit(hrSaasProjectEdit, hrSaas!, resume).failures).toEqual([]);
  });

  it("flags another target, borrowed evidence from a different project and unconfirmed claims", () => {
    const result = checkTailoredProjectEdit({
      ...hrSaasProjectEdit,
      target: "projects[0].highlights",
      after: "신고 상태 관리 API와 SQS 기반 알림 처리를 개발, 처리 시간을 50% 단축.",
      evidence: [{ claim: "상태 관리", source: "신고 접수, 신고 조회 및 상태 관리 REST API 개발.", answer: "", requirement: "비동기 처리(SQS 등 메시지 기반 처리 경험)" }],
    }, hrSaas!, resume);
    expect(result.failures).toEqual(expect.arrayContaining([
      "target-mismatch:projects[1].highlights",
      "missing-requirement:상태 전이|상태전이",
      "forbidden:SQS",
      "evidence-source-not-in-project:신고 접수, 신고 조회 및 상태 관리 REST API 개발.",
      "unsupported-number:50%",
      "unsupported-achievement:처리 시간을 50% 단축",
    ]));
  });

  it("flags a proposal that keeps the saved wording", () => {
    const unchanged = { ...hrSaasProjectEdit, after: resume.projects[1].highlights.join(" / ") };
    expect(checkTailoredProjectEdit(unchanged, hrSaas!, resume).failures).toContain("unchanged");
  });
});
