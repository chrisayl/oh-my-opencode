import type { PluginInput } from "@opencode-ai/plugin"
import type { OpenMemoryClient } from "../../features/openmemory/client"
import type { MemoryTags } from "../../features/openmemory/types"
import { formatContextForPrompt } from "../../features/openmemory/context"
import { getUserIdForScope } from "../../features/openmemory/tags"
import { log } from "../../shared"

export type InjectionMode = "minimal" | "full"

export interface OpenMemoryContextInjectorOptions {
  client: OpenMemoryClient
  tags: MemoryTags
  enabled?: boolean
  mode?: InjectionMode
  maxUserMemories?: number
  maxProjectMemories?: number
}

export function createOpenMemoryContextInjectorHook(
  ctx: PluginInput,
  options: OpenMemoryContextInjectorOptions
) {
  const {
    client,
    tags,
    enabled = false,
    mode = "minimal",
    maxUserMemories = 3,
    maxProjectMemories = 5,
  } = options
  const injectedSessions = new Set<string>()

  return {
    name: "openmemory-context-injector" as const,

    "chat.message": async (
      input: { sessionID: string },
      output: {
        parts: Array<{ type: string; text?: string; [key: string]: unknown }>
      }
    ): Promise<void> => {
      if (!client.isConfigured()) return
      if (!enabled) return

      if (injectedSessions.has(input.sessionID)) return
      injectedSessions.add(input.sessionID)

      const start = Date.now()

      try {
        const projectId = getUserIdForScope("project", tags)

        if (mode === "minimal") {
          const currentState = await client.listMemories(projectId, 1, "current_state")
          if (currentState.length > 0) {
            const stateText = currentState[0].content
            output.parts.unshift({
              type: "text",
              text: `[OPENMEMORY - Last Session State]\n${stateText}\n---`,
              synthetic: true,
            })
            log("[openmemory] Minimal context injected", {
              sessionID: input.sessionID,
              duration: Date.now() - start,
            })
          }
          return
        }

        const userMessage = output.parts
          .filter((p) => p.type === "text" && p.text)
          .map((p) => p.text)
          .join("\n")
          .trim()

        if (!userMessage) return

        const userId = getUserIdForScope("user", tags)

        const [userMemories, projectMemories] = await Promise.all([
          client.searchMemories(userMessage, userId, maxUserMemories),
          client.listMemories(projectId, maxProjectMemories),
        ])

        const context = formatContextForPrompt(userMemories, projectMemories)

        if (context) {
          output.parts.unshift({
            type: "text",
            text: context,
            synthetic: true,
          })

          log("[openmemory] Full context injected", {
            sessionID: input.sessionID,
            userMemories: userMemories.length,
            projectMemories: projectMemories.length,
            duration: Date.now() - start,
          })
        }
      } catch (error) {
        log("[openmemory] Context injection failed", {
          sessionID: input.sessionID,
          error: String(error),
        })
      }
    },

    event: async (input: { event: { type: string; properties?: unknown } }) => {
      if (input.event.type === "session.deleted") {
        const props = input.event.properties as
          | { info?: { id?: string } }
          | undefined
        if (props?.info?.id) {
          injectedSessions.delete(props.info.id)
        }
      }
    },
  }
}
