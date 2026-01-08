export const MEMORY_KEYWORDS = [
  "remember",
  "memorize",
  "save this",
  "note this",
  "keep in mind",
  "don't forget",
  "learn this",
  "store this",
  "record this",
  "make a note",
  "take note",
  "jot down",
  "commit to memory",
  "remember that",
  "never forget",
  "always remember",
]

export const MEMORY_NUDGE_MESSAGE = `[MEMORY TRIGGER DETECTED]
The user wants you to remember something. Use the \`openmemory\` tool with \`mode: "add"\` to save this.

Extract the key information and save it:
- Use \`scope: "project"\` for project-specific knowledge (e.g., "run tests with coverage")
- Use \`scope: "user"\` for cross-project preferences (e.g., "prefers concise responses")

DO NOT skip this step. The user explicitly asked you to remember.`
