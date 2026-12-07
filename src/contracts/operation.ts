import type { Locator, MatchQuality } from './locator';

export type OpKind = 'text' | 'attr' | 'style' | 'remove' | 'insert' | 'move' | 'media';
export type OpSource = 'user' | 'rule' | 'macro' | 'ai' | 'import';

/** כל שינוי בדף נשמר כפעולה. זה מקור האמת להיסטוריה, להחלה מחדש ולייצוא. */
export interface Operation {
  id: string;
  projectId: string;
  pageId: string;
  kind: OpKind;
  target: Locator;
  before: unknown;
  after: unknown;
  source: OpSource;
  groupId?: string;
  ts: number;
  schemaVersion: number;
}

export interface ApplyResult {
  opId: string;
  quality: MatchQuality;
  error?: string;
}
