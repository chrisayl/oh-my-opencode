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
  let MemoryClass: typeof import("openmemory-js").Memory | null = null

  const getMemoryClass = async () => {
    if (!MemoryClass) {
      const module = await import("openmemory-js")
      MemoryClass = module.Memory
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
        const Memory = await getMemoryClass()
        const mem = new Memory(userId)
        const tags = metadata ? buildMemoryTags(metadata) : []
        const result = await mem.add(content, { tags })
        log("[openmemory] Memory added", {
          userId,
          type: metadata?.type,
          tier: metadata?.tier,
          tags,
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
        const Memory = await getMemoryClass()
        const mem = new Memory(userId)
        await mem.add(`User preference: ${key} = ${value}`, {
          tags: ["preference", key],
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
        const Memory = await getMemoryClass()
        const mem = new Memory(userId)
        const results = await mem.search(`preference ${key}`, { limit: 5 })
        // Find the most recent preference matching this key
        for (const result of results as MemoryResult[]) {
          const match = result.content?.match(
            new RegExp(`${key}\\s*=\\s*(.+)$`, "i")
          )
          if (match) {
            return match[1].trim()
          }
        }
        return undefined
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
