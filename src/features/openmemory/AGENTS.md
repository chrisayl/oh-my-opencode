# OPENMEMORY FEATURE KNOWLEDGE BASE

## OVERVIEW

OpenMemory integration provides persistent memory across sessions and projects using the `openmemory-js` SDK (embedded, no separate server required).

## STRUCTURE

```
features/openmemory/
├── index.ts           # Exports
├── client.ts          # OpenMemory SDK wrapper with lazy loading
├── config.ts          # Configuration types (re-exported from schema)
├── context.ts         # Context formatting for prompt injection
├── tags.ts            # User/project scoping via SHA256 hashing
├── types.ts           # TypeScript interfaces
├── summary-saver.ts   # Summary saver wired into compaction hooks
└── openmemory-js.d.ts # Type declarations for openmemory-js SDK
```

## HOOKS

| Hook | Purpose |
|------|---------|
| `openmemory-context-injector` | Inject memories on first message of session |
| `openmemory-keyword-detector` | Detect "remember" keywords, nudge agent to save |
| `openmemory-compaction` | Tiered summarization (tool calls, compaction, idle) |

## TIERED SUMMARIZATION

Based on claude-bootstrap patterns. Summaries are captured at natural breakpoints:

| Tier | Trigger | Summary Type |
|------|---------|--------------|
| **QUICK** | ~20 tool calls | Brief progress snapshot (2-3 sentences) |
| **FULL** | ~50 tool calls OR compaction | Full summary with decisions (3-5 sentences) |
| **ARCHIVE** | Session idle | Comprehensive session summary (4-8 sentences) |

### Structured Memory Types

Each summary extracts structured data stored as separate memories:

| Type | Description | Use Case |
|------|-------------|----------|
| `session_summary` | What was accomplished | Session history |
| `decision` | Technical decisions with reasoning | Query "why did we choose X?" |
| `current_state` | What's actively being worked on | Resume context |
| `landmark` | Important code patterns/locations | Code navigation |
| `preference` | User preferences | Cross-project settings |
| `conversation` | General memory | Default type |

### Deduplication Logic
- Higher tier can overwrite lower tier
- Same tier within dedup window (default 30 min) is skipped
- Prevents duplicate summaries from compaction + idle

### Context Injection

On session start, memories are injected organized by type:
1. **Current State** - What was last being worked on
2. **Recent Decisions** - Key technical decisions
3. **Session History** - Previous session summaries
4. **Code Landmarks** - Important patterns
5. **Project Knowledge** - Other relevant memories
6. **User Preferences** - Cross-project preferences

## TOOL

The `openmemory` tool provides explicit memory management:

| Mode | Args | Description |
|------|------|-------------|
| `add` | content, scope?, type? | Store a memory |
| `search` | query, scope?, limit? | Find relevant memories |
| `list` | scope?, limit? | View recent memories |
| `preference` | key, value? | Get/set user preferences |
| `help` | - | Show usage guide |

## SCOPING

Memories are scoped via SHA256 hashes:
- **User scope**: `opencode_user_{hash(git_email)}` - Cross-project preferences
- **Project scope**: `opencode_project_{hash(directory)}` - Project-specific knowledge

## CONFIGURATION

```jsonc
{
  "openmemory": {
    "enabled": true,           // Opt-in (default: false)
    "tier": "hybrid",          // hybrid | fast | smart | deep
    "embeddings": {
      "provider": "openai",    // openai | gemini | ollama | synthetic
      "openaiApiKey": "..."    // Optional, uses env var if not set
    },
    "injection": {
      "maxUserMemories": 5,
      "maxProjectMemories": 10
    },
    "compaction": {
      "enabled": true,
      "saveSessionSummary": true,
      "summarizeOnIdle": true,
      "summaryModel": "anthropic/claude-haiku-4-5",
      "minExchangesForSummary": 3,
      "idleDebounceMs": 5000,
      "tier1ToolCalls": 20,     // Quick summary trigger
      "tier2ToolCalls": 50,     // Full summary trigger
      "dedupWindowMs": 1800000  // 30 min dedup window
    },
    "keywords": {
      "enabled": true,
      "customPatterns": ["log this"]
    }
  }
}
```

## MEMORY TIERS

| Tier | Description | API Calls |
|------|-------------|-----------|
| `fast` | Synthetic embeddings only | None |
| `smart` | Hybrid semantic + synthetic | Some |
| `deep` | Pure semantic embeddings | All |
| `hybrid` | Adaptive based on query | Varies |

## ANTI-PATTERNS

- Direct openmemory-js import (use client wrapper)
- Blocking on memory operations in hot paths
- Storing sensitive data without privacy considerations
- Ignoring scope (always specify user vs project)
