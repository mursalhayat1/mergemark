import type { Pr, ScoreResult } from '../../shared/scoring.js';

export type { Pr, ScoreResult };

export interface ScoreResponse {
  login: string;
  github_id: number | null;
  avatar_url: string;
  total_found: number;
  counted: number;
  prs: Pr[];
  score: ScoreResult;
  fetched_at: string;
  source: 'server' | 'browser';
  cached: boolean;
  stale: boolean;
}

export interface CertPayload {
  v: number;
  type: string;
  id: string;
  issuer: string;
  subject: { login: string; github_id: number | null };
  issued_at: string;
  specimen: boolean;
  claim: {
    method: 'github-issue' | 'none';
    issue_url?: string;
    issue_author?: string;
    issue_created_at?: string;
    note?: string;
  };
  score: {
    total: number;
    max: number;
    tier: string;
    components: { volume: number; breadth: number; consistency: number; recency: number };
  };
  evidence: {
    source: string;
    query: string;
    total_found: number;
    counted: number;
    repositories: number;
    owners: number;
    first_merged_at: string | null;
    last_merged_at: string | null;
    fetched_at: string;
    prs_sha256: string;
  };
  key_id: string;
}

export interface CertificateRecord {
  id: string;
  payload: string;
  signature: string;
  key_id: string;
  public_key: string;
  prs: Pr[];
  newer_id?: string | null;
}

export interface CertificateSummary {
  id: string;
  login: string;
  avatar_url: string | null;
  score: number;
  tier: string;
  counted: number;
  repos: number;
  issued_at: string;
  specimen: boolean;
}

export interface PublicKeyInfo {
  algorithm: string;
  key_id: string;
  public_key: string;
  public_key_hex: string;
  spki_pem: string;
}
