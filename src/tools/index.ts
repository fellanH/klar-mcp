import { Tool } from "@modelcontextprotocol/sdk/types.js";
import { ToolModule, ToolHandler } from "../types.js";

// Import all tools
import { tool as helloWorld } from "./hello-world.js";
import { tool as timestamp } from "./timestamp.js";
import { tool as uuid } from "./uuid.js";
import { tool as base64 } from "./base64.js";
import { tool as hash } from "./hash.js";
import { tool as jsonFormat } from "./json-format.js";
import { tool as envInfo } from "./env-info.js";
import { tool as textStats } from "./text-stats.js";
import { tool as regexTest } from "./regex-test.js";
import { tool as randomString } from "./random-string.js";
import { tool as shellCommand } from "./shell-command.js";

// Register all tools here
const toolModules: ToolModule[] = [
  helloWorld,
  timestamp,
  uuid,
  base64,
  hash,
  jsonFormat,
  envInfo,
  textStats,
  regexTest,
  randomString,
  shellCommand,
];

// Build the definitions list for ListToolsRequest
export const definitions: Tool[] = toolModules.map((t) => t.definition);

// Build a handler map for CallToolRequest
export const handlers: Map<string, ToolHandler> = new Map(
  toolModules.map((t) => [t.definition.name, t.handler])
);
