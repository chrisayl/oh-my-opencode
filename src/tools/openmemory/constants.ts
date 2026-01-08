export const TOOL_NAME = "openmemory"

export const TOOL_DESCRIPTION = `Manage persistent memory across sessions and projects.

Modes:
- "add": Store a memory (use scope: "user" for cross-project, "project" for project-specific)
- "search": Find relevant memories by query
- "list": View recent memories
- "preference": Get/set user preferences (always user-scoped)
- "help": Show usage guide

Scopes:
- "user": Cross-project preferences and knowledge (based on git email)
- "project": Project-specific knowledge (default)`

export const MEMORY_TYPES = [
  "preference",
  "project-config",
  "architecture",
  "error-solution",
  "learned-pattern",
  "conversation",
] as const
