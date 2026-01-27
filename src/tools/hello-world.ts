import { ToolModule } from "../types.js";

export const tool: ToolModule = {
  definition: {
    name: "hello_world",
    description: "A simple hello world tool that greets you",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Name to greet (optional)",
        },
      },
      required: [],
    },
  },

  handler: async (args) => {
    const name = (args.name as string) || "World";
    return {
      content: [{ type: "text", text: `Hello, ${name}!` }],
    };
  },
};
