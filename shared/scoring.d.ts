export interface Pr {
  repo: string;
  number: number;
  title: string;
  url: string;
  created_at: string;
  merged_at: string;
}

export interface ScoreResult {
  total: number;
  max: number;
  tier: string;
  asOf: string;
  components: {
    volume: { points: number; max: number; counted: number };
    breadth: { points: number; max: number; repos: number; owners: number; repoPoints: number; ownerPoints: number };
    consistency: {
      points: number;
      max: number;
      activeMonths: number;
      observedMonths: number;
      targetMonths: number;
      truncated: boolean;
    };
    recency: { points: number; max: number; last365: number; last90: number; yearPoints: number; quarterPoints: number };
  };
  stats: {
    counted: number;
    totalFound: number;
    truncated: boolean;
    repos: number;
    owners: number;
    firstMergedAt: string | null;
    lastMergedAt: string | null;
  };
  months: { key: string; count: number }[];
  topRepos: { repo: string; count: number }[];
}

export interface ParsedIssue {
  owner: string;
  repo: string;
  number: number;
  key: string;
  url: string;
}

export const MAX_COUNTED: number;
export const CLAIM_TITLE: string;
export const SPECIMEN_LOGIN: string;
export const SPECIMEN_ID: string;
export const KEY_ID_PREFIX: string;

export const SCORING: {
  max: number;
  volume: { max: number; saturatesAt: number };
  breadth: {
    max: number;
    repos: { max: number; saturatesAt: number };
    owners: { max: number; saturatesAt: number };
  };
  consistency: { max: number; windowMonths: number; targetMonths: number };
  recency: {
    max: number;
    year: { max: number; saturatesAt: number; days: number };
    quarter: { max: number; saturatesAt: number; days: number };
  };
};

export const TIERS: { min: number; name: string }[];

export function tierFor(total: number): string;
export function isValidLogin(s: unknown): boolean;
export function parseLoginInput(raw: unknown): { login: string | null; error: string | null };
export function parseIssueUrl(raw: unknown): ParsedIssue | null;
export function buildSearchQuery(login: string): string;
export function sortPrs(prs: Pr[]): Pr[];
export function normalizePrs(items: unknown[], login: string): Pr[];
export function prsDigestInput(prs: Pr[]): string;
export function prUrl(pr: { repo: string; number: number }): string;
export function avatarFor(login: string, githubId: number | null | undefined): string;
export function computeScore(prs: Pr[], opts?: { asOf?: string; totalFound?: number }): ScoreResult;
