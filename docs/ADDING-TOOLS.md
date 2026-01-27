# Adding New Tools

This guide walks you through creating custom MCP tools step-by-step.

## Understanding the Tool Structure

Every tool has two parts:

```typescript
{
  definition: { ... },  // What the AI sees (schema)
  handler: async () => { ... }  // What actually runs (code)
}
```

### The Definition

The definition tells the AI client:
- **name**: How to call this tool (use `snake_case`)
- **description**: What this tool does (be clear and specific)
- **inputSchema**: JSON Schema defining valid inputs

```typescript
definition: {
  name: "send_email",
  description: "Send an email to a recipient",
  inputSchema: {
    type: "object",
    properties: {
      to: { type: "string", description: "Recipient email address" },
      subject: { type: "string", description: "Email subject line" },
      body: { type: "string", description: "Email body content" }
    },
    required: ["to", "subject", "body"]
  }
}
```

### The Handler

The handler receives the validated arguments and returns a response:

```typescript
handler: async (args) => {
  // args is typed as Record<string, unknown>
  const to = args.to as string;

  // Do your work here...

  // Return result
  return {
    content: [{ type: "text", text: "Email sent!" }]
  };
}
```

## Step-by-Step: Create a Weather Tool

Let's build a tool that gets weather information.

### Step 1: Create the Tool File

Create `src/tools/weather.ts`:

```typescript
import { ToolModule } from "../types.js";

// Define the tool
export const weather: ToolModule = {
  definition: {
    name: "get_weather",
    description: "Get current weather for a city",
    inputSchema: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "City name (e.g., 'San Francisco')"
        },
        units: {
          type: "string",
          enum: ["celsius", "fahrenheit"],
          description: "Temperature units"
        }
      },
      required: ["city"]
    }
  },

  handler: async (args) => {
    const city = args?.city as string;
    const units = (args?.units as string) || "celsius";

    try {
      // In a real tool, you'd call a weather API here
      const weather = await fetchWeather(city, units);

      return {
        content: [{
          type: "text",
          text: `Weather in ${city}: ${weather.temp}°${units === "celsius" ? "C" : "F"}, ${weather.condition}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Error fetching weather: ${error}`
        }],
        isError: true
      };
    }
  }
};

// Helper function (mock implementation)
async function fetchWeather(city: string, units: string) {
  // Replace with actual API call
  return { temp: 22, condition: "Sunny" };
}
```

### Step 2: Register the Tool

Open `src/tools/index.ts` and add your tool:

```typescript
// Add import at the top
import { weather } from "./weather.js";

// Add to tools array
const tools: ToolModule[] = [
  helloWorld,
  timestamp,
  // ... other tools
  weather,  // Add your tool here
];
```

### Step 3: Build and Test

```bash
npm run build
```

Restart your Claude client and test:
> "What's the weather in San Francisco?"

## Input Schema Patterns

### Required vs Optional Parameters

```typescript
inputSchema: {
  type: "object",
  properties: {
    requiredParam: { type: "string" },
    optionalParam: { type: "string" }
  },
  required: ["requiredParam"]  // Only list required ones
}
```

### Enum (Fixed Choices)

```typescript
format: {
  type: "string",
  enum: ["json", "xml", "csv"],
  description: "Output format"
}
```

### Numbers with Constraints

```typescript
count: {
  type: "number",
  minimum: 1,
  maximum: 100,
  description: "Number of items (1-100)"
}
```

### Arrays

```typescript
tags: {
  type: "array",
  items: { type: "string" },
  description: "List of tags"
}
```

### Nested Objects

```typescript
config: {
  type: "object",
  properties: {
    enabled: { type: "boolean" },
    timeout: { type: "number" }
  }
}
```

## Response Patterns

### Simple Text Response

```typescript
return {
  content: [{ type: "text", text: "Hello!" }]
};
```

### Multiple Content Items

```typescript
return {
  content: [
    { type: "text", text: "Here's the data:" },
    { type: "text", text: JSON.stringify(data, null, 2) }
  ]
};
```

### Error Response

```typescript
return {
  content: [{ type: "text", text: "Something went wrong: " + error.message }],
  isError: true
};
```

### Structured Data (as JSON)

```typescript
return {
  content: [{
    type: "text",
    text: JSON.stringify({
      status: "success",
      results: [1, 2, 3]
    }, null, 2)
  }]
};
```

## Error Handling Best Practices

Always wrap your handler logic in try-catch:

```typescript
handler: async (args) => {
  try {
    // Validate inputs
    if (!args?.input) {
      return {
        content: [{ type: "text", text: "Missing required input" }],
        isError: true
      };
    }

    // Do work
    const result = await doSomething(args.input as string);

    // Return success
    return {
      content: [{ type: "text", text: result }]
    };

  } catch (error) {
    // Return error
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${message}` }],
      isError: true
    };
  }
}
```

## Writing Good Descriptions

Your `description` helps the AI decide when to use your tool. Be specific:

```typescript
// Bad - too vague
description: "Does file operations"

// Good - clear and specific
description: "Read the contents of a text file given its path"
```

```typescript
// Bad - doesn't explain output
description: "Analyze text"

// Good - explains what it returns
description: "Count words, characters, sentences, and paragraphs in text"
```

## Testing Your Tool

### Manual Testing

1. Build: `npm run build`
2. Run directly: `echo '{"jsonrpc":"2.0","method":"tools/call","params":{"name":"your_tool","arguments":{"input":"test"}},"id":1}' | node dist/index.js`

### With Claude

1. Configure your MCP client to use this server
2. Restart the client
3. Ask Claude to use your tool by name or describe what you want to do

## Common Issues

### Tool Not Appearing

- Did you add it to the `tools` array in `src/tools/index.ts`?
- Did you rebuild (`npm run build`)?
- Did you restart your Claude client?

### Arguments Are Undefined

- Check that your `inputSchema` property names match what you're accessing
- Remember `args` is `Record<string, unknown>` - cast appropriately
- Handle the case where optional args are missing

### Import Errors

- Use `.js` extension in imports (TypeScript compiles to JS)
- Use `type: "module"` compatible imports

## Example Tools Reference

Look at the existing tools for patterns:

| Tool File | Good Example Of |
|-----------|-----------------|
| `hello-world.ts` | Simplest possible tool |
| `timestamp.ts` | Enum parameters |
| `uuid.ts` | Optional number with min/max |
| `base64.ts` | Required params, two operations |
| `hash.ts` | Multiple algorithm support |
| `json-format.ts` | Parsing and validation |
| `text-stats.ts` | Returning structured data |
| `regex-test.ts` | Complex string processing |
| `shell-command.ts` | System interaction, security |
