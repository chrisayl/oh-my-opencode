import { describe, test, expect } from "bun:test"
import { createOpenMemoryKeywordDetectorHook, MEMORY_KEYWORDS, MEMORY_NUDGE_MESSAGE } from "./index"

describe("openmemory-keyword-detector", () => {
  describe("createOpenMemoryKeywordDetectorHook", () => {
    test("should detect 'remember' keyword and add nudge message", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "Please remember that I prefer dark mode" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(2)
      expect(output.parts[1].text).toBe(MEMORY_NUDGE_MESSAGE)
      expect((output.parts[1] as { synthetic?: boolean }).synthetic).toBe(true)
    })

    test("should detect 'save this' keyword", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "save this preference for later" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(2)
    })

    test("should detect 'don't forget' keyword", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "don't forget this important detail" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(2)
    })

    test("should not trigger for keywords inside code blocks", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "```\nremember this is in a code block\n```" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(1)
    })

    test("should not trigger for keywords inside inline code", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "The `remember` function is deprecated" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(1)
    })

    test("should not trigger when no keywords present", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "Just a normal message without triggers" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(1)
    })

    test("should support custom keyword patterns", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook(["log this"])
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "Please log this for future reference" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(2)
    })

    test("should be case insensitive", async () => {
      // #given
      const hook = createOpenMemoryKeywordDetectorHook()
      const input = { sessionID: "test-session" }
      const output = {
        parts: [{ type: "text", text: "REMEMBER this is uppercase" }],
      }

      // #when
      await hook["chat.message"](input, output)

      // #then
      expect(output.parts.length).toBe(2)
    })
  })

  describe("MEMORY_KEYWORDS", () => {
    test("should include standard memory keywords", () => {
      // #then
      expect(MEMORY_KEYWORDS).toContain("remember")
      expect(MEMORY_KEYWORDS).toContain("memorize")
      expect(MEMORY_KEYWORDS).toContain("save this")
      expect(MEMORY_KEYWORDS).toContain("don't forget")
      expect(MEMORY_KEYWORDS).toContain("note this")
    })
  })
})
