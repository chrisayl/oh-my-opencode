# PROJECT KNOWLEDGE BASE

OpenCode plugin: multi-model agent orchestration (Claude Opus 4.5, GPT-5.2, Gemini 3, Grok), 11 LSP tools, AST-Grep, Claude Code compatibility layer. "oh-my-zsh" for OpenCode.

## COMMANDS

```bash
bun run typecheck           # Type check
bun run build               # ESM + declarations + schema
bun run rebuild             # Clean + Build
bun test                    # Run ALL tests (380+)
bun test src/path/file.test.ts              # Run single test file
bun test --test-name-pattern "pattern"      # Filter by test name
bun test src/hooks/                         # Run tests in directory
```

## CODE STYLE

### Imports
```typescript
// 1. Bun/Node built-ins
import { spawn, type Subprocess } from "bun"
import { readFileSync } from "fs"
import { extname, resolve } from "path"

// 2. External packages (alphabetical)
import { z } from "zod"

// 3. Internal absolute imports
import type { BackgroundManager } from "../features/background-agent"
import { createTodoContinuationEnforcer } from "./todo-continuation-enforcer"

// 4. Types use `import type` when only importing types
import type { Diagnostic, ResolvedServer } from "./types"
```

### Naming Conventions
| Element | Convention | Example |
|---------|------------|---------|
| Directories | kebab-case | `background-agent/`, `todo-continuation-enforcer/` |
| Files | kebab-case | `config-manager.ts`, `utils.test.ts` |
| Functions | camelCase | `createBuiltinAgents()`, `getLanguageId()` |
| Factory functions | `createXXX` prefix | `createTodoContinuationEnforcer()`, `createMyHook()` |
| Classes | PascalCase | `LSPServerManager`, `LSPClient` |
| Interfaces/Types | PascalCase | `ManagedClient`, `ResolvedServer` |
| Constants | UPPER_SNAKE_CASE | `IDLE_TIMEOUT`, `DEFAULT_MODEL` |
| Private class members | prefix with `private` | `private clients`, `private cleanupInterval` |

### TypeScript Strict Mode
```typescript
// tsconfig.json enforces strict: true
// NEVER use:
as any           // Type assertion to any
@ts-ignore       // Suppressing errors  
@ts-expect-error // Expecting errors
!                // Non-null assertion (prefer optional chaining)

// PREFER:
?.               // Optional chaining
??               // Nullish coalescing
unknown          // Over any when type is unknown
```

### Error Handling
```typescript
// Empty catch blocks are forbidden. Always handle or log:
try {
  managed.client.stop()
} catch (error) {
  // Swallow intentionally on cleanup - document why
}

// Prefer early returns for guards:
if (!managed) return
if (!client.isAlive()) return

// Async error handling - always await and handle:
async function doWork(): Promise<void> {
  try {
    await riskyOperation()
  } catch (error) {
    // Handle or rethrow with context
    throw new Error(`Failed to do work: ${error}`)
  }
}
```

### Testing Style (BDD)
```typescript
import { afterEach, beforeEach, describe, expect, test } from "bun:test"

describe("component-name", () => {
  // Setup
  beforeEach(() => { /* reset state */ })
  afterEach(() => { /* cleanup */ })

  test("should do X when Y", async () => {
    // #given - setup preconditions
    const sessionID = "main-123"
    setMainSession(sessionID)

    // #when - execute action
    await hook.handler({
      event: { type: "session.idle", properties: { sessionID } },
    })

    // #then - verify outcome
    expect(promptCalls.length).toBe(1)
    expect(promptCalls[0].text).toContain("TODO CONTINUATION")
  })
})
```

### Module Exports
```typescript
// Barrel pattern in index.ts - re-export everything:
export * from "./types"
export * from "./constants"
export { createMyTool } from "./tools"

// Named exports preferred over default exports
export const myAgent: AgentConfig = { ... }  // Good
export default myAgent                        // Avoid
```

## STRUCTURE

```
oh-my-opencode/
├── src/
│   ├── agents/        # 7 AI agents - see src/agents/AGENTS.md
│   ├── hooks/         # 22 lifecycle hooks - see src/hooks/AGENTS.md
│   ├── tools/         # LSP, AST-Grep, session mgmt - see src/tools/AGENTS.md
│   ├── features/      # Claude Code compat layer - see src/features/AGENTS.md
│   ├── auth/          # Google Antigravity OAuth - see src/auth/AGENTS.md
│   ├── shared/        # Cross-cutting utilities - see src/shared/AGENTS.md
│   ├── cli/           # CLI installer, doctor - see src/cli/AGENTS.md
│   ├── mcp/           # MCP configs: context7, grep_app
│   ├── config/        # Zod schema, TypeScript types
│   └── index.ts       # Main plugin entry
├── script/            # build-schema.ts, publish.ts, generate-changelog.ts
└── dist/              # Build output (ESM + .d.ts)
```

## TDD (MANDATORY)

Follow RED-GREEN-REFACTOR for new features and bug fixes:

| Phase | Action | Verification |
|-------|--------|--------------|
| **RED** | Write failing test first | `bun test path/file.test.ts` → FAIL |
| **GREEN** | Write MINIMAL code to pass | `bun test path/file.test.ts` → PASS |
| **REFACTOR** | Clean up, tests stay green | `bun test path/file.test.ts` → PASS |

- Test files: `*.test.ts` alongside source
- NEVER delete failing tests - fix the code
- One test at a time, don't batch

## ANTI-PATTERNS

| Category | Forbidden |
|----------|-----------|
| Type Safety | `as any`, `@ts-ignore`, `@ts-expect-error` |
| Package Manager | npm, yarn, npx (use bun only) |
| File Ops | Bash mkdir/touch/rm for code files |
| Publishing | Direct `bun publish`, local version bump |
| Agent Behavior | High temp (>0.3), broad tool access |
| Hooks | Heavy PreToolUse logic, blocking without reason |
| Error Handling | Empty catch blocks `catch(e) {}` |
| Exports | Default exports (prefer named) |

## AGENT MODELS

| Agent | Default Model | Purpose |
|-------|---------------|---------|
| Sisyphus | anthropic/claude-opus-4-5 | Primary orchestrator |
| oracle | openai/gpt-5.2 | Strategy, code review |
| librarian | anthropic/claude-sonnet-4-5 | Docs, OSS research |
| explore | opencode/grok-code | Fast codebase grep |
| frontend-ui-ux-engineer | google/gemini-3-pro-preview | UI generation |
| document-writer | google/gemini-3-pro-preview | Technical docs |
| multimodal-looker | google/gemini-3-flash | PDF/image analysis |

## DEPLOYMENT

**GitHub Actions workflow_dispatch only**

1. Never modify package.json version locally
2. Commit & push to dev
3. Trigger: `gh workflow run publish -f bump=patch|minor|major`

## NOTES

- **OpenCode**: Requires >= 1.0.150
- **Bun only**: `bun run`, `bun test`, `bunx` (NEVER npm/npx)
- **Types**: bun-types (not @types/node)
- **JSONC**: Config files support comments and trailing commas
- **Temperature**: 0.1 for code agents, max 0.3
