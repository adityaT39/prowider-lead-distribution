/** What a tool reports after it ran. */
export interface ToolResult {
  title: string;
  /** False when something happened that the tool did not expect. */
  ok: boolean;
  details: string[];
}
