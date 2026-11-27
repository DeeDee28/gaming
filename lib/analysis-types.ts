import type { Source } from '../data/types';

export type RoundAnalysis = {
  winner: string;
  confidence: 'high' | 'medium' | 'low';
  summary: string;
  reasons: { title: string; detail: string; sources: Source[] }[];
  scenario: string;
  counter: string;
  community: { summary: string; sources: Source[] } | null;
  sources: Source[];
  analyzedAt: number;
};

export type AnalysisState =
  | { status: 'ready'; analysis: RoundAnalysis }
  | { status: 'pending'; retryAfter: number }
  | { status: 'disabled' | 'mirror' | 'unavailable' | 'limit' };
