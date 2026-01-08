import { describe, test, expect } from "bun:test"
import { formatContextForPrompt, formatMemoryForDisplay } from "./context"
import type { MemoryResult } from "./types"

describe("openmemory/context", () => {
  describe("formatContextForPrompt", () => {
    test("should return empty string when no memories", () => {
      // #given
      const userMemories: MemoryResult[] = []
      const projectMemories: MemoryResult[] = []

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toBe("")
    })

    test("should format session summaries under Session History", () => {
      // #given
      const userMemories: MemoryResult[] = []
      const projectMemories: MemoryResult[] = [
        {
          id: "1",
          content: "Built authentication system with JWT",
          tags: ["type:session_summary", "tier:FULL"],
        },
      ]

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("[OPENMEMORY - Session Context]")
      expect(result).toContain("## Session History:")
      expect(result).toContain("[FULL]")
      expect(result).toContain("Built authentication system with JWT")
    })

    test("should format decisions under Recent Decisions", () => {
      // #given
      const userMemories: MemoryResult[] = []
      const projectMemories: MemoryResult[] = [
        {
          id: "1",
          content: "DECISION: Use RS256 for JWT - REASON: Better for microservices",
          tags: ["type:decision"],
        },
      ]

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("## Recent Decisions:")
      expect(result).toContain("Use RS256 for JWT")
    })

    test("should format current state prominently", () => {
      // #given
      const userMemories: MemoryResult[] = []
      const projectMemories: MemoryResult[] = [
        {
          id: "1",
          content: "Working on token refresh endpoint, need to add error handling",
          tags: ["type:current_state"],
        },
      ]

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("## Current State:")
      expect(result).toContain("token refresh endpoint")
    })

    test("should format user preferences", () => {
      // #given
      const userMemories: MemoryResult[] = [
        { id: "1", content: "User prefers dark mode" },
      ]
      const projectMemories: MemoryResult[] = []

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("## User Preferences:")
      expect(result).toContain("User prefers dark mode")
    })

    test("should categorize uncategorized memories under Project Knowledge", () => {
      // #given
      const userMemories: MemoryResult[] = []
      const projectMemories: MemoryResult[] = [
        { id: "1", content: "Run tests with bun test" },
      ]

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("## Project Knowledge:")
      expect(result).toContain("Run tests with bun test")
    })

    test("should truncate long content", () => {
      // #given
      const longContent = "A".repeat(600)
      const userMemories: MemoryResult[] = [
        { id: "1", content: longContent },
      ]
      const projectMemories: MemoryResult[] = []

      // #when
      const result = formatContextForPrompt(userMemories, projectMemories)

      // #then
      expect(result).toContain("...")
      expect(result.length).toBeLessThan(longContent.length)
    })
  })

  describe("formatMemoryForDisplay", () => {
    test("should format memory with type and tier tags", () => {
      // #given
      const memory: MemoryResult = {
        id: "1",
        content: "Test memory content",
        tags: ["type:session_summary", "tier:ARCHIVE"],
      }

      // #when
      const result = formatMemoryForDisplay(memory)

      // #then
      expect(result).toContain("[session_summary]")
      expect(result).toContain("[ARCHIVE]")
      expect(result).toContain("Test memory content")
    })

    test("should handle memories without tags", () => {
      // #given
      const memory: MemoryResult = {
        id: "1",
        content: "Test memory",
      }

      // #when
      const result = formatMemoryForDisplay(memory)

      // #then
      expect(result).toContain("Test memory")
    })
  })
})
