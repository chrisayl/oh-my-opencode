export type { OpenMemoryConfig } from "../../config/schema"

export interface MemoryResult {
  id: string
  content: string
  score?: number
  primary_sector?: string
  sectors?: string[]
  salience?: number
  tags?: string[]
  metadata?: Record<string, unknown>
  created_at?: string
  last_seen_at?: string
}

export interface AddMemoryResult {
  id: string
  primary_sector: string
  sectors: string[]
}

export interface MemoryTags {
  user: string
  project: string
}

export type MemoryScope = "user" | "project"

export type EmbeddingProvider = "openai" | "gemini" | "ollama" | "synthetic"

export type MemoryTier = "hybrid" | "fast" | "smart" | "deep"

export type MemoryType =
  | "session_summary"
  | "decision"
  | "current_state"
  | "landmark"
  | "preference"
  | "conversation"

export type SummaryTier = "QUICK" | "FULL" | "ARCHIVE"

export interface StructuredMemoryMetadata {
  type: MemoryType
  tier?: SummaryTier
  sessionID?: string
  files?: string[]
  timestamp?: number
}

export function buildMemoryTags(metadata: StructuredMemoryMetadata): string[] {
  const tags: string[] = [`type:${metadata.type}`]
  if (metadata.tier) {
    tags.push(`tier:${metadata.tier}`)
  }
  if (metadata.sessionID) {
    tags.push(`session:${metadata.sessionID}`)
  }
  return tags
}

export function parseMemoryTags(tags: string[]): Partial<StructuredMemoryMetadata> {
  const result: Partial<StructuredMemoryMetadata> = {}
  for (const tag of tags) {
    if (tag.startsWith("type:")) {
      result.type = tag.slice(5) as MemoryType
    } else if (tag.startsWith("tier:")) {
      result.tier = tag.slice(5) as SummaryTier
    } else if (tag.startsWith("session:")) {
      result.sessionID = tag.slice(8)
    }
  }
  return result
}
