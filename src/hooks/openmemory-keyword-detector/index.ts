import { MEMORY_KEYWORDS, MEMORY_NUDGE_MESSAGE } from "./constants"
import { log } from "../../shared"

export { MEMORY_KEYWORDS, MEMORY_NUDGE_MESSAGE } from "./constants"

export function createOpenMemoryKeywordDetectorHook(customPatterns?: string[]) {
  const allPatterns = [...MEMORY_KEYWORDS, ...(customPatterns ?? [])]
  const keywordPattern = new RegExp(`\\b(${allPatterns.join("|")})\\b`, "i")

  return {
    name: "openmemory-keyword-detector" as const,

    "chat.message": async (
      input: { sessionID: string },
      output: {
        parts: Array<{ type: string; text?: string; [key: string]: unknown }>
      }
    ): Promise<void> => {
      const promptText = output.parts
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text)
        .join("\n")

      const textWithoutCode = promptText
        .replace(/```[\s\S]*?```/g, "")
        .replace(/`[^`]+`/g, "")

      if (keywordPattern.test(textWithoutCode)) {
        log("[openmemory] Memory keyword detected", {
          sessionID: input.sessionID,
        })

        output.parts.push({
          type: "text",
          text: MEMORY_NUDGE_MESSAGE,
          synthetic: true,
        })
      }
    },
  }
}
