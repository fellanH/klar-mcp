# Architecture Overview

This document explains how the MCP server works internally.

## The MCP Protocol

MCP uses [JSON-RPC 2.0](https://www.jsonrpc.org/specification) over stdio. The client (Claude) sends JSON requests, and your server sends JSON responses.

### Message Flow

```
Client                          Server
  │                               │
  │  ──── initialize ──────────►  │  Connection setup
  │  ◄─── initialized ─────────   │
  │                               │
  │  ──── tools/list ──────────►  │  "What tools do you have?"
  │  ◄─── [tool definitions] ───  │
  │                               │
  │  ──── tools/call ──────────►  │  "Run this tool"
  │  ◄─── [result] ────────────   │
  │                               │
```

### Example Messages

**Request** (client → server):
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {}
}
```

**Response** (server → client):
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {
        "name": "hello_world",
        "description": "A simple greeting tool",
        "inputSchema": { ... }
      }
    ]
  }
}
```

## Code Structure

```
src/
├── index.ts      # Server setup and request routing
├── types.ts      # TypeScript interfaces
└── tools/
    ├── index.ts  # Tool registry
    └── *.ts      # Individual tools
```

### `src/index.ts` - The Server

This file has one job: connect the MCP protocol to your tools.

```typescript
// 1. Create server instance
const server = new Server(
  { name: "klar-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }  // We expose tools
);

// 2. Handle "list all tools" requests
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: definitions  // From tools/index.ts
}));

// 3. Handle "call a tool" requests
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const handler = handlers.get(name);  // From tools/index.ts

  if (!handler) {
    return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
  }

  return await handler(args);
});

// 4. Connect via stdio
const transport = new StdioServerTransport();
await server.connect(transport);
```

**Why stdio?** It's simple and universal. The client spawns your server as a subprocess and communicates via stdin/stdout. No ports, no networking setup.

### `src/types.ts` - Type Definitions

Defines the shape of a tool module:

```typescript
export interface ToolModule {
  definition: {
    name: string;
    description: string;
    inputSchema: {
      type: "object";
      properties?: Record<string, unknown>;
      required?: string[];
    };
  };
  handler: (args: Record<string, unknown> | undefined) => Promise<{
    content: Array<{ type: string; text: string }>;
    isError?: boolean;
  }>;
}
```

This interface ensures all tools have consistent structure.

### `src/tools/index.ts` - The Registry

Collects all tools and exports them in two formats:

```typescript
import { helloWorld } from "./hello-world.js";
import { timestamp } from "./timestamp.js";
// ... more imports

const tools: ToolModule[] = [
  helloWorld,
  timestamp,
  // ... more tools
];

// For ListToolsRequest - array of definitions
export const definitions = tools.map(t => t.definition);

// For CallToolRequest - map of name → handler
export const handlers = new Map(
  tools.map(t => [t.definition.name, t.handler])
);
```

**Why two formats?**
- `definitions`: The client needs an array to display available tools
- `handlers`: The server needs fast lookup by name when calling

### Individual Tool Files

Each tool is self-contained:

```typescript
// src/tools/example.ts
import { ToolModule } from "../types.js";

export const example: ToolModule = {
  definition: {
    name: "example",
    description: "What this tool does",
    inputSchema: {
      type: "object",
      properties: {
        input: { type: "string" }
      },
      required: ["input"]
    }
  },

  handler: async (args) => {
    const input = args?.input as string;
    return {
      content: [{ type: "text", text: `Result: ${input}` }]
    };
  }
};
```

## Data Flow Example

Let's trace what happens when Claude calls `hello_world`:

```
1. Claude sends:
   {"method": "tools/call", "params": {"name": "hello_world", "arguments": {"name": "Alice"}}}

2. StdioServerTransport receives on stdin

3. Server.setRequestHandler(CallToolRequestSchema) fires

4. handlers.get("hello_world") returns the handler function

5. handler({ name: "Alice" }) executes

6. Returns: { content: [{ type: "text", text: "Hello, Alice!" }] }

7. Server wraps in JSON-RPC response

8. StdioServerTransport writes to stdout

9. Claude receives: {"result": {"content": [{"type": "text", "text": "Hello, Alice!"}]}}
```

## Adding Capabilities

MCP supports more than just tools. You can extend this server with:

### Resources

Let clients read data (like files):

```typescript
const server = new Server(info, {
  capabilities: {
    tools: {},
    resources: {}  // Add this
  }
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    { uri: "file:///config.json", name: "Configuration" }
  ]
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  // Return resource content
});
```

### Prompts

Provide reusable prompt templates:

```typescript
capabilities: {
  tools: {},
  prompts: {}  // Add this
}

server.setRequestHandler(ListPromptsRequestSchema, async () => ({
  prompts: [
    { name: "code_review", description: "Review code for issues" }
  ]
}));
```

## Error Handling

The server has three levels of error handling:

### 1. Tool-Level Errors

Handled inside each tool's handler:

```typescript
handler: async (args) => {
  try {
    // ... work
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error}` }],
      isError: true
    };
  }
}
```

### 2. Request-Level Errors

Handled in the CallToolRequest handler:

```typescript
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const handler = handlers.get(name);
  if (!handler) {
    return {
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
      isError: true
    };
  }
  // ...
});
```

### 3. Server-Level Errors

The MCP SDK handles protocol errors automatically.

## TypeScript Compilation

```
src/               →  tsc  →  dist/
├── index.ts                  ├── index.js      (runtime)
├── types.ts                  ├── index.d.ts    (types)
└── tools/                    ├── types.js
    └── *.ts                  └── tools/
                                  └── *.js
```

Key `tsconfig.json` settings:

```json
{
  "compilerOptions": {
    "target": "ES2022",        // Modern JS features
    "module": "NodeNext",      // ES modules
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "declaration": true,       // Generate .d.ts files
    "strict": true             // Full type checking
  }
}
```

**Important**: Use `.js` extensions in imports because that's what Node.js sees at runtime:

```typescript
// Correct (even though source file is .ts)
import { helloWorld } from "./hello-world.js";

// Wrong (won't resolve at runtime)
import { helloWorld } from "./hello-world";
```

## Security Considerations

### Shell Command Tool

The `shell_command` tool is powerful but dangerous. Note its safeguards:

```typescript
// Timeout prevents hanging
const { stdout, stderr } = await execPromise(command, {
  timeout: 30000,           // 30 second max
  maxBuffer: 1024 * 1024,   // 1MB output limit
  cwd: cwd || process.cwd()
});
```

### Environment Variables

The `env_info` tool filters sensitive data:

```typescript
// Only expose safe variables
const safeVars = ['PATH', 'HOME', 'USER', 'SHELL', 'TERM', 'LANG'];
```

### Input Validation

Always validate inputs in handlers:

```typescript
handler: async (args) => {
  // Validate required fields
  if (!args?.input || typeof args.input !== "string") {
    return {
      content: [{ type: "text", text: "Invalid input" }],
      isError: true
    };
  }
  // ...
}
```
