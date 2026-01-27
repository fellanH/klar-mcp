import { Tool, CallToolResult } from "@modelcontextprotocol/sdk/types.js";

export type ToolHandler = (args: Record<string, unknown>) => Promise<CallToolResult>;

export interface ToolModule {
  definition: Tool;
  handler: ToolHandler;
}
