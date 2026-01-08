# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

```bash
bun install            # Install dependencies (bun only - never npm/yarn)
bun run typecheck      # Type check
bun run build          # ESM + declarations + JSON schema
bun run build:schema   # Rebuild schema only (after modifying src/config/schema.ts)
bun test               # Run tests
```

**Local testing**: Point OpenCode to your local build via `"plugin": ["file:///path/to/oh-my-opencode/dist/index.js"]` in `~/.config/opencode/opencode.json`.

**Publishing**: GitHub Actions only via `gh workflow run publish -f bump=patch|minor|major`. Never run `bun publish` directly or modify package.json version locally.

## Architecture Overview

oh-my-opencode is a batteries-included OpenCode plugin providing multi-model agent orchestration, LSP/AST tools, and Claude Code compatibility.

```
src/
├── agents/        # 7 AI agents (Sisyphus orchestrator + specialists)
├── hooks/         # 22 lifecycle hooks (context injection, error recovery, output control)
├── tools/         # LSP (11 tools), AST-Grep, session management, background tasks
├── features/      # Claude Code compatibility layer (commands, skills, MCPs, hooks)
├── mcp/           # Built-in MCP servers (context7, grep_app, websearch)
├── auth/          # Google Antigravity OAuth
├── config/        # Zod schema and TypeScript types
├── cli/           # Interactive installer and config manager
├── shared/        # Cross-cutting utilities
└── index.ts       # Main plugin entry point
```

### Agent Architecture

| Agent | Model | Purpose |
|-------|-------|---------|
| Sisyphus | anthropic/claude-opus-4-5 | Primary orchestrator with extended thinking |
| oracle | openai/gpt-5.2 | Architecture, debugging, code review |
| librarian | anthropic/claude-sonnet-4-5 | Docs lookup, GitHub research |
| explore | opencode/grok-code | Fast codebase exploration |
| frontend-ui-ux-engineer | google/gemini-3-pro-preview | UI generation |
| document-writer | google/gemini-3-pro-preview | Technical writing |
| multimodal-looker | google/gemini-3-flash | PDF/image analysis |

### Hook System

Hooks intercept agent lifecycle events: `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `Stop`, `onSummarize`. Key hooks include context injection (AGENTS.md, rules), error recovery, output truncation, and session notifications.

### Claude Code Compatibility

Full compatibility with Claude Code configuration:
- **Commands**: `~/.claude/commands/*.md`, `.claude/commands/*.md`
- **Skills**: `~/.claude/skills/*/SKILL.md`
- **Agents**: `~/.claude/agents/*.md`
- **MCPs**: `.mcp.json`, `~/.claude/.mcp.json`
- **Hooks**: `settings.json` (PreToolUse/PostToolUse/UserPromptSubmit/Stop)

## Adding New Components

**Agents**: Create `.ts` in `src/agents/`, add to `builtinAgents` in index.ts, update types.ts if needed.

**Hooks**: Create directory in `src/hooks/` with `createXXXHook()` function, export from `src/hooks/index.ts`.

**Tools**: Create directory in `src/tools/` with `constants.ts`, `types.ts`, `tools.ts`, `index.ts`, add to `builtinTools`.

**MCPs**: Add config in `src/mcp/`, export from `src/mcp/index.ts`.

## Conventions

- **Package manager**: Bun only (`bun run`, `bun test`, `bunx`)
- **Types**: Use `bun-types`, not `@types/node`
- **Naming**: kebab-case directories, `createXXXHook`/`createXXXTool` factories
- **Testing**: TDD with RED-GREEN-REFACTOR; BDD comments (`#given`, `#when`, `#then`)
- **Temperature**: 0.1 for code agents, max 0.3
- **Exports**: Barrel pattern in index.ts files

## Anti-Patterns

- `as any`, `@ts-ignore`, `@ts-expect-error` (fix types properly)
- npm/yarn instead of bun
- Heavy computation in PreToolUse hooks
- High temperature (>0.3) for code agents
- Broad tool access for agents (prefer explicit `include`)
- Using year 2024 in code/prompts (use current year)

## Configuration

User config: `~/.config/opencode/oh-my-opencode.json`
Project config: `.opencode/oh-my-opencode.json`

Schema with autocomplete: `"$schema": "https://raw.githubusercontent.com/code-yeongyu/oh-my-opencode/master/assets/oh-my-opencode.schema.json"`

JSONC format supported (comments, trailing commas).

## Complexity Hotspots

| File | Lines | Description |
|------|-------|-------------|
| `src/index.ts` | 464 | Main plugin, all hook/tool initialization |
| `src/cli/config-manager.ts` | 669 | JSONC parsing, environment detection |
| `src/auth/antigravity/fetch.ts` | 621 | Token refresh, URL rewriting |
| `src/tools/lsp/client.ts` | 611 | LSP protocol, JSON-RPC lifecycle |
| `src/agents/sisyphus.ts` | 504 | Orchestrator system prompt |
