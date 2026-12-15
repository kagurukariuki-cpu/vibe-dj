import type { DeckSource } from './types';

export function canRecord(source: DeckSource): boolean {
  return source.supportsPersistence && source.supportsExport;
}

export function canAnalyze(source: DeckSource): boolean {
  return source.supportsAnalysis !== 'none';
}

export function canExport(source: DeckSource): boolean {
  return source.supportsExport;
}
