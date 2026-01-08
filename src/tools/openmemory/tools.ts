import { tool, type ToolDefinition } from "@opencode-ai/plugin"
import type { OpenMemoryClient } from "../../features/openmemory/client"
import type { MemoryTags, StructuredMemoryMetadata, MemoryType } from "../../features/openmemory/types"
import { getUserIdForScope } from "../../features/openmemory/tags"
import { log } from "../../shared"
import { TOOL_DESCRIPTION, MEMORY_TYPES } from "./constants"
import type { OpenMemoryToolArgs, MemoryMode, MemoryScope } from "./types"

export function createOpenMemoryTool(
  client: OpenMemoryClient,
  tags: MemoryTags
): ToolDefinition {
  return tool({
    description: TOOL_DESCRIPTION,
    args: {
      mode: tool.schema
        .enum(["add", "search", "list", "preference", "help"])
        .optional()
        .describe("Operation mode"),
      content: tool.schema
        .string()
        .optional()
        .describe("Memory content to store (for 'add' mode)"),
      query: tool.schema
        .string()
        .optional()
        .describe("Search query (for 'search' mode)"),
      scope: tool.schema
        .enum(["user", "project"])
        .optional()
        .describe("Memory scope: 'user' (cross-project) or 'project' (default)"),
      type: tool.schema
        .enum(MEMORY_TYPES)
        .optional()
        .describe("Memory type classification"),
      key: tool.schema
        .string()
        .optional()
        .describe("Preference key (for 'preference' mode)"),
      value: tool.schema
        .string()
        .optional()
        .describe("Preference value to set (for 'preference' mode)"),
      limit: tool.schema
        .number()
        .optional()
        .describe("Max results to return"),
    },

    async execute(args: OpenMemoryToolArgs): Promise<string> {
      if (!client.isConfigured()) {
        return JSON.stringify({
          success: false,
          error: "OpenMemory is not enabled. Set openmemory.enabled: true in config.",
        })
      }

      const mode: MemoryMode = args.mode ?? "help"
      const scope: MemoryScope = args.scope ?? "project"
      const userId = getUserIdForScope(scope, tags)

      try {
        switch (mode) {
          case "add": {
            if (!args.content) {
              return JSON.stringify({
                success: false,
                error: "content is required for 'add' mode",
              })
            }

            const memoryType = (args.type ?? "conversation") as MemoryType
            const metadata: StructuredMemoryMetadata = {
              type: memoryType,
              timestamp: Date.now(),
            }

            const result = await client.addMemory(args.content, userId, metadata)

            log("[openmemory] Memory added", {
              scope,
              type: args.type,
              id: result.id,
            })

            return JSON.stringify({
              success: true,
              message: `Memory stored in ${scope} scope`,
              id: result.id,
              sector: result.primary_sector,
              sectors: result.sectors,
            })
          }

          case "search": {
            if (!args.query) {
              return JSON.stringify({
                success: false,
                error: "query is required for 'search' mode",
              })
            }

            const results = await client.searchMemories(
              args.query,
              userId,
              args.limit ?? 10
            )

            return JSON.stringify({
              success: true,
              query: args.query,
              scope,
              count: results.length,
              memories: results.map((m) => ({
                id: m.id,
                content: m.content,
                score: Math.round((m.score ?? m.salience ?? 0) * 100),
                sector: m.primary_sector,
              })),
            })
          }

          case "list": {
            const results = await client.listMemories(userId, args.limit ?? 20)

            return JSON.stringify({
              success: true,
              scope,
              count: results.length,
              memories: results.map((m) => ({
                id: m.id,
                content: truncate(m.content, 200),
                sector: m.primary_sector,
                tags: m.tags,
              })),
            })
          }

          case "preference": {
            if (!args.key) {
              return JSON.stringify({
                success: false,
                error: "key is required for 'preference' mode",
              })
            }

            const userScopeId = getUserIdForScope("user", tags)

            if (args.value !== undefined) {
              await client.storePreference(userScopeId, args.key, args.value)
              return JSON.stringify({
                success: true,
                action: "set",
                key: args.key,
                value: args.value,
              })
            }

            const value = await client.getPreference(userScopeId, args.key)
            return JSON.stringify({
              success: true,
              action: "get",
              key: args.key,
              value: value ?? null,
            })
          }

          case "help":
          default:
            return JSON.stringify({
              success: true,
              usage: {
                modes: ["add", "search", "list", "preference", "help"],
                scopes: {
                  user: "Cross-project preferences and knowledge",
                  project: "Project-specific knowledge (default)",
                },
                types: MEMORY_TYPES,
                examples: [
                  {
                    mode: "add",
                    content: "User prefers dark mode",
                    scope: "user",
                    type: "preference",
                  },
                  { mode: "search", query: "coding preferences" },
                  { mode: "list", scope: "project" },
                  { mode: "preference", key: "theme", value: "dark" },
                  { mode: "preference", key: "theme" },
                ],
              },
            })
        }
      } catch (error) {
        log("[openmemory] Tool error", { mode, error: String(error) })
        return JSON.stringify({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },
  })
}

function truncate(text: string, maxLen: number): string {
  if (!text) return ""
  if (text.length <= maxLen) return text
  return text.slice(0, maxLen - 3).trimEnd() + "..."
}
