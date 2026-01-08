import type { BuiltinSkill } from "./types"

const playwrightSkill: BuiltinSkill = {
  name: "playwright",
  description: "MUST USE for any browser-related tasks. Browser automation via Playwright MCP - verification, browsing, information gathering, web scraping, testing, screenshots, and all browser interactions.",
  template: `# Playwright Browser Automation

This skill provides browser automation capabilities via the Playwright MCP server.`,
  mcpConfig: {
    playwright: {
      command: "npx",
      args: ["@playwright/mcp@latest"],
    },
  },
}

const rememberingSessionsSkill: BuiltinSkill = {
  name: "remembering-sessions",
  description: "Use when user asks 'how should I...', 'what's the best approach...', 'why did we...', 'do you remember...', OR when stuck on a problem, OR for architecture decisions. Searches session memory.",
  template: `# Remembering Sessions

**Core principle:** Search before reinventing. Searching costs nothing; reinventing or repeating mistakes costs everything.

## When to Search Memory

Search OpenMemory in these situations:

**After understanding the task:**
- User asks "how should I..." or "what's the best approach..."
- Making architectural decisions after exploring the codebase
- Need implementation guidance for something discussed before

**When you're stuck:**
- Investigated a problem and can't find the solution
- Facing a complex problem without obvious solution
- Need to follow an unfamiliar workflow

**When historical signals are present:**
- User says "last time", "before", "we discussed", "you implemented"
- User asks "why did we...", "what was the reason..."
- User says "do you remember...", "what do we know about..."

**Don't search:**
- For current codebase structure (use Grep/Read first)
- For info already in current conversation
- Before understanding what you're being asked

## How to Search

Use the \`openmemory\` tool with search mode:

\`\`\`
openmemory tool:
  mode: "search"
  query: "[specific query about what you're looking for]"
  scope: "project"  # or "user" for cross-project preferences
  limit: 10
\`\`\`

### Search Tips

1. **Be specific**: "JWT authentication decision" not "auth"
2. **Search for decisions**: "why did we choose" + topic
3. **Search for patterns**: "how to implement" + feature type
4. **Search for gotchas**: "problem with" or "error" + topic

### Memory Types to Look For

The search will return memories tagged by type:
- \`session_summary\` - What was accomplished in past sessions
- \`decision\` - Technical decisions with reasoning
- \`current_state\` - Last known work state
- \`landmark\` - Important code patterns

## Example Workflow

User: "How should I implement the caching layer?"

1. First, explore current codebase with Grep/Read
2. Then search memory: \`openmemory(mode="search", query="caching implementation decision")\`
3. Review results for past decisions and approaches
4. Synthesize findings into recommendation

## Don't Dump Raw Results

When you find relevant memories:
- Synthesize into actionable insights
- Reference specific decisions/reasoning
- Don't just paste raw memory content
- Keep response focused on user's question`,
}

export function createBuiltinSkills(): BuiltinSkill[] {
  return [playwrightSkill, rememberingSessionsSkill]
}
