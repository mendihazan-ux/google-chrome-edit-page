/** איך מוצאים שוב רכיב בדף. כמה דרכים במקביל; בהחלה נבחרת ההתאמה עם הניקוד הגבוה. */
export interface Locator {
  css: string;
  xpath: string;
  tag: string;
  textHash?: string;
  textSample?: string;
  attrs?: Record<string, string>;
  shadowPath?: string[];
  framePath?: string[];
}

export type MatchQuality = 'exact' | 'fuzzy' | 'missing' | 'conflict';
