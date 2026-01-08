import type { MemoryResult } from "./types"
import { parseMemoryTags } from "./types"

interface CategorizedMemories {
  summaries: MemoryResult[]
  decisions: MemoryResult[]
  currentState: MemoryResult[]
  landmarks: MemoryResult[]
  other: MemoryResult[]
}

function categorizeMemories(memories: MemoryResult[]): CategorizedMemories {
  const result: CategorizedMemories = {
    summaries: [],
    decisions: [],
    currentState: [],
    landmarks: [],
    other: [],
  }

  for (const mem of memories) {
    const parsed = parseMemoryTags(mem.tags ?? [])
    switch (parsed.type) {
      case "session_summary":
        result.summaries.push(mem)
        break
      case "decision":
        result.decisions.push(mem)
        break
      case "current_state":
        result.currentState.push(mem)
        break
      case "landmark":
        result.landmarks.push(mem)
        break
      default:
        result.other.push(mem)
    }
  }

  return result
}

export function formatContextForPrompt(
  userMemories: MemoryResult[],
  projectMemories: MemoryResult[]
): string {
  const parts: string[] = ["[OPENMEMORY - Session Context]"]
  const categorized = categorizeMemories(projectMemories)

  if (categorized.currentState.length > 0) {
    parts.push("\n## Current State:")
    const latest = categorized.currentState[0]
    parts.push(truncate(latest.content, 500))
  }

  if (categorized.decisions.length > 0) {
    parts.push("\n## Recent Decisions:")
    for (const mem of categorized.decisions.slice(0, 5)) {
      parts.push(`- ${truncate(mem.content, 200)}`)
    }
  }

  if (categorized.summaries.length > 0) {
    parts.push("\n## Session History:")
    for (const mem of categorized.summaries.slice(0, 3)) {
      const parsed = parseMemoryTags(mem.tags ?? [])
      const tierLabel = parsed.tier ? `[${parsed.tier}]` : ""
      parts.push(`- ${tierLabel} ${truncate(mem.content, 300)}`)
    }
  }

  if (categorized.landmarks.length > 0) {
    parts.push("\n## Code Landmarks:")
    for (const mem of categorized.landmarks.slice(0, 5)) {
      parts.push(`- ${truncate(mem.content, 150)}`)
    }
  }

  if (categorized.other.length > 0) {
    parts.push("\n## Project Knowledge:")
    for (const mem of categorized.other.slice(0, 5)) {
      parts.push(`- ${truncate(mem.content, 200)}`)
    }
  }

  if (userMemories.length > 0) {
    parts.push("\n## User Preferences:")
    for (const mem of userMemories) {
      parts.push(`- ${truncate(mem.content, 200)}`)
    }
  }

  if (parts.length === 1) {
    return ""
  }

  parts.push("\n---")
  return parts.join("\n")
}

export function formatMemoryForDisplay(memory: MemoryResult): string {
  const parsed = parseMemoryTags(memory.tags ?? [])
  const typeLabel = parsed.type ? `[${parsed.type}]` : ""
  const tierLabel = parsed.tier ? `[${parsed.tier}]` : ""
  return `${typeLabel}${tierLabel} ${truncate(memory.content, 300)}`
}

function truncate(text: string, maxLen: number): string {
  if (!text) return ""
  if (text.length <= maxLen) return text
  return text.slice(0, maxLen - 3).trimEnd() + "..."
}
