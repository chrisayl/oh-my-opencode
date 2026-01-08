import type { MEMORY_TYPES } from "./constants"

export type MemoryType = (typeof MEMORY_TYPES)[number]

export type MemoryMode = "add" | "search" | "list" | "preference" | "help"

export type MemoryScope = "user" | "project"

export interface OpenMemoryToolArgs {
  mode?: MemoryMode
  content?: string
  query?: string
  scope?: MemoryScope
  type?: MemoryType
  key?: string
  value?: string
  limit?: number
}
