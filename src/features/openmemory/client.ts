import type {
  OpenMemoryConfig,
  MemoryResult,
  AddMemoryResult,
  StructuredMemoryMetadata,
  MemoryType,
} from "./types"
import { buildMemoryTags } from "./types"
import { log } from "../../shared"

/**
 * OpenMemory client interface for memory operations
 */
export interface OpenMemoryClient {
  searchMemories(
    query: string,
    userId: string,
    limit?: number,
    filterType?: MemoryType
  ): Promise<MemoryResult[]>
  addMemory(
    content: string,
    userId: string,
    metadata?: StructuredMemoryMetadata
  ): Promise<AddMemoryResult>
  listMemories(
    userId: string,
    limit?: number,
    filterType?: MemoryType
  ): Promise<MemoryResult[]>
  storePreference(userId: string, key: string, value: string): Promise<void>
  getPreference(userId: string, key: string): Promise<string | undefined>
  isConfigured(): boolean
}

/**
 * Create an OpenMemory client with the given configuration.
 * Configures environment variables for openmemory-js SDK.
 */
export function createOpenMemoryClient(
  config: OpenMemoryConfig
): OpenMemoryClient {
  // Set environment variables for openmemory-js
  if (config.dbPath) {
    process.env.OM_DB_PATH = expandPath(config.dbPath)
  } else {
    // Default to ~/.config/opencode/openmemory.sqlite
    const xdgConfig =
      process.env.XDG_CONFIG_HOME ??
      `${process.env.HOME ?? "~"}/.config`
    process.env.OM_DB_PATH = `${xdgConfig}/opencode/openmemory.sqlite`
  }

  process.env.OM_TIER = config.tier ?? "hybrid"

  const embeddings = config.embeddings ?? {}
  process.env.OM_EMBEDDINGS = embeddings.provider ?? "openai"

  if (embeddings.openaiApiKey) {
    process.env.OPENAI_API_KEY = embeddings.openaiApiKey
  }
  if (embeddings.geminiApiKey) {
    process.env.GEMINI_API_KEY = embeddings.geminiApiKey
  }
  if (embeddings.ollamaUrl) {
    process.env.OM_OLLAMA_URL = embeddings.ollamaUrl
  }
  if (embeddings.ollamaModel) {
    process.env.OM_OLLAMA_MODEL = embeddings.ollamaModel
  }

  // Lazy load Memory class to avoid initialization until needed
  // IMPORTANT: Import from openmemory-js/dist/core/memory directly to avoid
  // triggering the server startup that happens when importing from main entry point
  let MemoryClass: typeof import("openmemory-js/dist/core/memory").Memory | null = null

  async function withRedirectedConsole<T>(fn: () => Promise<T>): Promise<T> {
    const originalConsoleError = console.error
    const originalConsoleLog = console.log
    console.error = (...args: unknown[]) => {
      log("[openmemory-js]", args.map(a => typeof a === "string" ? a : JSON.stringify(a)).join(" "))
    }
    console.log = (...args: unknown[]) => {
      log("[openmemory-js]", args.map(a => typeof a === "string" ? a : JSON.stringify(a)).join(" "))
    }
    try {
      return await fn()
    } finally {
      console.error = originalConsoleError
      console.log = originalConsoleLog
    }
  }

  const getMemoryClass = async (): Promise<typeof import("openmemory-js/dist/core/memory").Memory> => {
    if (!MemoryClass) {
      await withRedirectedConsole(async () => {
        const module = await import("openmemory-js/dist/core/memory")
        MemoryClass = module.Memory
      })
    }
    if (!MemoryClass) {
      throw new Error("Failed to load openmemory-js Memory class")
    }
    return MemoryClass
  }

  const configured = config.enabled ?? false

  return {
    isConfigured() {
      return configured
    },

    async searchMemories(
      query: string,
      userId: string,
      limit = 10,
      filterType?: MemoryType
    ): Promise<MemoryResult[]> {
      try {
        return await withRedirectedConsole(async () => {
          const Memory = await getMemoryClass()
          const mem = new Memory(userId)
          const results = (await mem.search(query, { limit: limit * 2 })) as MemoryResult[]

          if (filterType) {
            const filtered = results.filter((r) =>
              r.tags?.includes(`type:${filterType}`)
            )
            return filtered.slice(0, limit)
          }
          return results.slice(0, limit)
        })
      } catch (error) {
        log("[openmemory] Search failed", { error: String(error), userId })
        return []
      }
    },

    async addMemory(
      content: string,
      userId: string,
      metadata?: StructuredMemoryMetadata
    ): Promise<AddMemoryResult> {
      try {
        const result = await withRedirectedConsole(async () => {
          const Memory = await getMemoryClass()
          const mem = new Memory(userId)
          const tags = metadata ? buildMemoryTags(metadata) : []
          return await mem.add(content, { tags })
        })
        log("[openmemory] Memory added", {
          userId,
          type: metadata?.type,
          tier: metadata?.tier,
          tags: metadata ? buildMemoryTags(metadata) : [],
        })
        return result as AddMemoryResult
      } catch (error) {
        log("[openmemory] Add failed", { error: String(error), userId })
        throw error
      }
    },

    async listMemories(
      userId: string,
      limit = 20,
      filterType?: MemoryType
    ): Promise<MemoryResult[]> {
      try {
        return await withRedirectedConsole(async () => {
          const Memory = await getMemoryClass()
          const mem = new Memory(userId)
          const results = (await mem.search("", { limit: limit * 2 })) as MemoryResult[]

          if (filterType) {
            const filtered = results.filter((r) =>
              r.tags?.includes(`type:${filterType}`)
            )
            return filtered.slice(0, limit)
          }
          return results.slice(0, limit)
        })
      } catch (error) {
        log("[openmemory] List failed", { error: String(error), userId })
        return []
      }
    },

    async storePreference(
      userId: string,
      key: string,
      value: string
    ): Promise<void> {
      try {
        await withRedirectedConsole(async () => {
          const Memory = await getMemoryClass()
          const mem = new Memory(userId)
          await mem.add(`User preference: ${key} = ${value}`, {
            tags: ["preference", key],
          })
        })
        log("[openmemory] Preference stored", { userId, key })
      } catch (error) {
        log("[openmemory] Store preference failed", { error: String(error) })
      }
    },

    async getPreference(
      userId: string,
      key: string
    ): Promise<string | undefined> {
      try {
        return await withRedirectedConsole(async () => {
          const Memory = await getMemoryClass()
          const mem = new Memory(userId)
          const results = await mem.search(`preference ${key}`, { limit: 5 })
          for (const result of results as MemoryResult[]) {
            const match = result.content?.match(
              new RegExp(`${key}\\s*=\\s*(.+)$`, "i")
            )
            if (match) {
              return match[1].trim()
            }
          }
          return undefined
        })
      } catch (error) {
        log("[openmemory] Get preference failed", { error: String(error) })
        return undefined
      }
    },
  }
}

/**
 * Expand ~ to home directory
 */
function expandPath(path: string): string {
  if (path.startsWith("~")) {
    const home = process.env.HOME ?? process.env.USERPROFILE ?? ""
    return path.replace("~", home)
  }
  return path
}
