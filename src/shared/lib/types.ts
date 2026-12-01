export type SkillName =
  | "review-document"
  | "resume-to-json"
  | "company-to-json"
  | "generate-intro"
  | "pdf-summary"
  | "discover-experience"
  | "prepare-interview"
  | "write-follow-up"
  | "tailor-resume"
  | "resume-editor";
export type InputMode = "text" | "file" | "url";
export type TaskKind =
  | "resume"
  | "company"
  | "intro"
  | "experienceDiscovery"
  | "resumeTailoring";
export type LogLevel = "info" | "success" | "error";
export type ModelReasoningEffort = "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "ultra";
export type IntroTone = "balanced" | "confident" | "collaborative" | "problemSolving";

export type AgentProvider = "codex" | "claude";

export interface AgentSettings {
  provider?: AgentProvider;
  model: string;
  modelReasoningEffort: ModelReasoningEffort | "";
}

export interface AgentRunOptions {
  provider?: AgentProvider;
  model?: string;
  modelReasoningEffort?: ModelReasoningEffort;
}

export interface ResumeExperienceItem {
  company: string;
  role: string;
  period: string;
  description: string;
}

export interface ResumeContactItem {
  label: string;
  value: string;
  url: string;
}

export interface ResumeProjectItem {
  company?: string;
  period?: string;
  role?: string;
  name: string;
  description: string;
  subtitle: string;
  link: string;
  linkLabel: string;
  techStack: string[];
  highlights: string[];
}

export interface Resume {
  education?: string[];
  qualifications?: string[];
  name: string;
  headline: string;
  summary: string;
  desiredPosition: string;
  careerYears: number;
  careerDurationText: string;
  pdfProfileImageDataUrl?: string;
  pdfProfileImageVisible?: boolean;
  contacts: ResumeContactItem[];
  techStack: string[];
  experience: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  achievements: string[];
  pdfHighlights: string[];
  strengths: string[];
  pdfStrengths: string[];
}

export interface Company {
  companyName: string;
  companyDescription: string;
  jobTitle: string;
  jobDescription: string;
  requirements: string[];
  preferredSkills: string[];
  techStack: string[];
}

export interface Intro {
  oneLineIntro: string;
  shortIntro: string;
  longIntro: string;
  fitReasons: string[];
  matchedSkills: string[];
  gapNotes: string[];
  missingButRelevant: string[];
}

export type ExperienceDiscoveryStatus = "question" | "draft" | "done";

export interface ExperienceDiscoveryMessage {
  role: "assistant" | "user";
  content: string;
}

export interface DiscoveredExperienceDraft {
  category: "experience" | "project";
  title: string;
  organization: string;
  role: string;
  period: string;
  description: string;
  techStack: string[];
}

export interface ExperienceDiscoveryTurn {
  status: ExperienceDiscoveryStatus;
  message: string;
  draft: DiscoveredExperienceDraft | null;
  revision?: { description: string; summary: string } | null;
}

export interface ExperienceDiscoverySession extends ExperienceDiscoveryTurn {
  requirement: string;
  messages: ExperienceDiscoveryMessage[];
  sourceResumeSnapshot: string;
  sourceCompanyJson: string;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    message: string;
    details?: string;
  };
}

export interface StreamLogPayload {
  level: LogLevel;
  phase: string;
  message: string;
}

export interface PipelineLog extends StreamLogPayload {
  id: string;
  task: TaskKind;
  at: string;
}
