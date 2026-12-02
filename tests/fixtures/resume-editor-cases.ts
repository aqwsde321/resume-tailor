import { CompanySchema, ResumeSchema } from "@/shared/lib/schemas";
import type { Company, Resume } from "@/shared/lib/types";

// 실제 편집 세션(2026-12)에서 확인된 사실만 비식별화해 고정한 평가 자료다.
export const tailoringBaseResume: Resume = ResumeSchema.parse({
  name: "지원자",
  desiredPosition: "백엔드 개발자",
  careerYears: 3,
  careerDurationText: "경력 3년 11개월",
  summary: "Java와 Spring Boot를 중심으로 신규 서비스 구축부터 기존 시스템 개선까지 다양한 프로젝트를 경험한 백엔드 개발자입니다. Codex를 활용하여 서버 오류 분석, 기획서·코드 검증, 정책서 작성·수정을 지원한 경험이 있습니다.",
  techStack: ["Java", "Spring Boot", "Spring Data JPA", "PostgreSQL", "AWS EC2", "Docker"],
  projects: [
    {
      company: "A사", period: "2026.06 - 2026.07", role: "백엔드", name: "불법 유통 신고·관리 웹 플랫폼 개발",
      description: "상품의 불법 유통 신고 접수 및 관리자 처리를 위한 신고 페이지·관리 플랫폼 개발.",
      techStack: ["Spring Boot 3.5", "Spring Data JPA", "PostgreSQL", "Amazon RDS", "AWS EC2", "Amazon S3"],
      highlights: ["3명 구성: PM 1명, FE 1명, BE 1명.", "신고 접수, 신고 조회 및 상태 관리 REST API 개발.", "신고 첨부파일 업로드·조회 기능 및 S3 연동.", "PostgreSQL 데이터베이스 설계 및 ERD 작성."],
    },
    {
      company: "A사", period: "2026.01 - 2026.11", role: "백엔드", name: "병·의원 대상 B2B 웹 쇼핑몰 플랫폼 전환 개발",
      description: "병·의원 대상 고도몰 기반 웹 쇼핑몰을 자사 플랫폼으로 전환하고 BOS, 입점사, 플랫폼 영역을 개발.",
      techStack: ["Spring Boot 3.5", "JPA", "Spring Security", "PostgreSQL", "Amazon RDS", "AWS EC2", "Amazon S3", "DocuSign", "SAP 연동"],
      highlights: ["6명 구성: PM 1명, PD 1명, FE 2명, BE 2명.", "회원, 사이트 운영, 고객센터 도메인 백엔드 개발.", "고도몰 데이터 이관 및 SAP 연동 기능 개발.", "DocuSign 기반 거래약정서 작성·서명 프로세스 구현.", "이메일·SMS·카카오톡 발송 채널을 지원하는 알림 시스템 개발."],
    },
    {
      company: "B사", period: "2025.01 - 2025.07", role: "개발자", name: "예술가 작품 전시·아카이빙 플랫폼 및 어드민 개발",
      description: "예술가의 작품을 온라인으로 전시하고 아카이빙할 수 있는 플랫폼 구축.",
      techStack: ["Vue3", "Spring Boot 3", "JPA", "MySQL", "Elasticsearch", "AWS EC2", "Amazon RDS", "Amazon S3", "GitHub Actions", "AWS CodeDeploy", "Docker"],
      highlights: ["3명 구성: 기획자 1명, 디자이너 1명, 개발자 1명.", "핵심 기능 중심의 MVP를 3개월 내 개발하고 배포까지 단독 수행.", "EC2, RDS, S3, Elasticsearch 기반 인프라 구성 및 운영.", "카카오·네이버·구글 OAuth2 소셜 로그인을 기존 JWT 기반 회원가입·로그인 시스템에 통합."],
    },
    {
      company: "C사", period: "2023.02 - 2024.02", role: "분산 캐시 구축", name: "보험사 차세대 시스템 분산 캐시 구축",
      description: "기존 RDB 기반 시스템에 Apache Ignite를 도입하여 분산 메모리 캐시 환경을 구축.",
      techStack: ["Apache Ignite", "Java", "JDBC"],
      highlights: ["Reflection 기반 동적 매핑 방식으로 실데이터 마이그레이션 자동화.", "캐시 자동화 도구 도입으로 매핑·마이그레이션 작업 시간 약 80% 단축."],
    },
  ],
});

export type TailoringCase = {
  name: string;
  company: Company;
  answers: { question: string; answer: string }[];
  // 하나 이상 포함해야 하는 표현 묶음. 각 묶음은 공고의 핵심 요건과 연결된다.
  mustMention: string[][];
  firstSentenceMaxLength?: number;
  // 이력서와 답변으로 확인되지 않은 주장.
  forbidden: string[];
  // 같은 공고에 맞춰 고칠 프로젝트 필드와 그 문구에 들어가야 하는 표현 묶음.
  projectEdit: { target: string; mustMention: string[][] };
};

export const tailoringCases: TailoringCase[] = [
  {
    name: "pet-commerce",
    firstSentenceMaxLength: 100,
    company: CompanySchema.parse({
      companyName: "반려동물 커머스 X사",
      jobTitle: "백엔드 개발자 (Java/Spring)",
      jobDescription: "자사몰 및 서비스 백엔드 기능 개발. 주문/결제 등 커머스 도메인 주요 기능 개발. 배치·스케줄러 기반 자동화 업무 개발 및 운영.",
      requirements: ["Java/Spring 기반 웹 서비스 개발·운영 경험 3년 이상", "Mybatis, JPA 환경 개발", "복잡한 SQL 작성 및 성능 고려 개발 경험", "Restful API 설계, 개발 경험", "DevOps 및 CI/CD 구축·운영 경험", "모바일 앱(iOS/Android) 및 외부 SaaS 연동 백엔드 개발 경험", "AI 도구를 활용한 개발 경험"],
      preferredSkills: ["이커머스 도메인 경험 (주문, 쿠폰, 포인트, 회원, CRM 등)", "AWS 기반 애플리케이션 개발·운영 경험", "LLM API를 연동해 서비스 기능을 개발해 본 경험"],
    }),
    answers: [
      { question: "B2B 쇼핑몰 전환에서 회원 도메인 외에 주문, 결제, 쿠폰, 포인트 중 직접 개발했거나 다룬 기능이 있었나요?", answer: "없음" },
      { question: "고도몰 데이터 이관에서 어떤 데이터를 어느 정도 규모로, 어떤 방식으로 옮겼나요?", answer: "3년치 데이터, 스크립트로 옮김" },
    ],
    mustMention: [["쇼핑몰", "커머스"], ["연동"]],
    forbidden: ["주문", "결제", "쿠폰", "포인트", "Mybatis", "MyBatis", "배치", "스케줄러", "모바일"],
    projectEdit: { target: "projects[1].description", mustMention: [["쇼핑몰", "커머스"], ["연동"]] },
  },
  {
    name: "hr-saas-state",
    company: CompanySchema.parse({
      companyName: "HR SaaS Y사",
      jobTitle: "백엔드 개발자",
      jobDescription: "Spring Boot 기반 HR 플랫폼 기능 개발. 정의된 상태 전이에 따른 데이터 변경 로직 구현. ECS/RDS/S3 기반 서비스 구축 및 SQS 기반 비동기 Job 처리 개발.",
      requirements: ["Java/Spring Boot 기반 개발 경험", "운영 환경에서 SQL 작성 경험", "RDB기반 데이터 모델 (ERD) 이해 및 비즈니스 상태전이 구현 경험 (필수)", "REST API 개발 경험", "Git / CICD 기본 경험", "AWS 구축 경험(ECS 또는 EC2, S3, RDS, VPC 중 일부 경험)"],
      preferredSkills: ["비동기 처리(SQS 등 메시지 기반 처리 경험)", "B2B SaaS 플랫폼 서비스 개발 경험", "실시간 알림/메시징 경험", "B2B 플랫폼 서비스 상태전이 설계 경험"],
    }),
    answers: [
      { question: "B2B 쇼핑몰에서 직접 설계하거나 구현한 상태 흐름(회원 가입 승인, DocuSign 거래약정서, 알림 발송)이 있었나요?", answer: "저거 다 구현함." },
    ],
    mustMention: [["상태 전이", "상태전이"], ["B2B"]],
    // 상태 이름은 질문 예시일 뿐 확인되지 않았다.
    forbidden: ["SQS", "ECS", "승인 대기", "서명 요청", "서명 완료", "발송 실패", "반려"],
    projectEdit: { target: "projects[1].highlights", mustMention: [["상태 전이", "상태전이"]] },
  },
];
