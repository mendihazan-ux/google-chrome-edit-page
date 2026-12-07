export type ModuleId =
  | 'core' | 'text' | 'element' | 'design' | 'media' | 'dom'
  | 'screenshot' | 'project' | 'automation' | 'ai';

export type Surface = 'popup' | 'bar' | 'panel' | 'pro' | 'menu';

/** מצב יכולת שמוצג למשתמש ליד כל פעולה. */
export type Capability = 'supported' | 'limited' | 'unsupported' | 'needs-permission';

export interface CommandContext {
  tabId?: number;
  url?: string;
}

export interface Command<A = void, R = unknown> {
  id: string;
  title: { he: string; en: string };
  keywords: string[];
  module: ModuleId;
  surfaces: Surface[];
  destructive?: boolean;
  status(ctx: CommandContext): Capability | Promise<Capability>;
  run(ctx: CommandContext, args: A): Promise<R>;
}
