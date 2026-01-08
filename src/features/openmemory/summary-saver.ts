import type { PluginInput } from "@opencode-ai/plugin"
import type { OpenMemoryClient } from "./client"
import type { MemoryTags, StructuredMemoryMetadata, SummaryTier as SummaryTierType } from "./types"
import { getUserIdForScope } from "./tags"
import { log } from "../../shared"

const DEFAULT_SUMMARY_MODEL = "anthropic/claude-haiku-4-5"
const DEFAULT_TIER1_TOOL_CALLS = 20
const DEFAULT_TIER2_TOOL_CALLS = 50
const DEFAULT_MIN_EXCHANGES = 3
const DEFAULT_IDLE_DEBOUNCE_MS = 5000
const DEFAULT_DEDUP_WINDOW_MS = 30 * 60 * 1000

export enum SummaryTier {
  QUICK = 1,
  FULL = 2,
  ARCHIVE = 3,
}

const STRUCTURED_PROMPT = `Analyze this conversation and extract structured information. Output in this exact format:

<summary>
[2-8 sentences summarizing what was accomplished, current state, and next steps]
</summary>

<decisions>
[List any technical decisions made, one per line. Format: "DECISION: [what] - REASON: [why]". Leave empty if none.]
</decisions>

<files>
[List files created or modified, one per line. Leave empty if none.]
</files>

<current_state>
[1-2 sentences: What is actively being worked on? What's the immediate next step?]
</current_state>

Be specific and factual. If a section has no content, leave it empty but keep the tags.`

export interface SummarySaverOptions {
  client: OpenMemoryClient
  tags: MemoryTags
  saveSessionSummary?: boolean
  summarizeOnIdle?: boolean
  summaryModel?: string
  minExchangesForSummary?: number
  idleDebounceMs?: number
  tier1ToolCalls?: number
  tier2ToolCalls?: number
  dedupWindowMs?: number
}

interface MessageInfo {
  sessionID?: string
  role?: string
  summary?: boolean
  finish?: boolean
}

interface MessagePart {
  type: string
  text?: string
}

interface SessionMessage {
  info: MessageInfo & { time?: { created?: number } }
  parts?: MessagePart[]
}

interface SessionState {
  toolCallCount: number
  lastSummaryTier: SummaryTier | null
  lastSummaryTime: number
  lastSummaryToolCount: number
}

interface ExtractedContent {
  summary: string
  decisions: string[]
  files: string[]
  currentState: string
}

export interface OpenMemorySummarySaver {
  markSessionForSummary: (sessionID: string) => void
  handleEvent: (event: { type: string; properties?: unknown }) => Promise<void>
  handleToolCall: (sessionID: string) => Promise<void>
}

function extractConversationText(messages: SessionMessage[], maxLength = 50000): string {
  const exchanges: string[] = []

  for (const msg of messages) {
    if (!msg.parts) continue
    const text = msg.parts
      .filter((p) => p.type === "text" && p.text)
      .map((p) => p.text)
      .join("\n")
      .trim()

    if (!text) continue

    const role = msg.info.role === "user" ? "User" : "Assistant"
    exchanges.push(`${role}: ${text}`)
  }

  let result = exchanges.join("\n\n---\n\n")
  if (result.length > maxLength) {
    result = result.slice(-maxLength)
    const firstBreak = result.indexOf("\n\n---\n\n")
    if (firstBreak > 0) {
      result = result.slice(firstBreak + 7)
    }
  }
  return result
}

function countExchanges(messages: SessionMessage[]): number {
  return messages.filter((m) => m.info.role === "user").length
}

function parseStructuredResponse(text: string): ExtractedContent {
  const extractTag = (tag: string): string => {
    const regex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i")
    const match = text.match(regex)
    return match?.[1]?.trim() ?? ""
  }

  const summary = extractTag("summary")
  const decisionsRaw = extractTag("decisions")
  const filesRaw = extractTag("files")
  const currentState = extractTag("current_state")

  const decisions = decisionsRaw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.includes("DECISION:"))

  const files = filesRaw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("["))

  return { summary, decisions, files, currentState }
}

function tierToString(tier: SummaryTier): SummaryTierType {
  return SummaryTier[tier] as SummaryTierType
}

export function createOpenMemorySummarySaver(
  ctx: PluginInput,
  options: SummarySaverOptions
): OpenMemorySummarySaver {
  const {
    client,
    tags,
    saveSessionSummary = true,
    summarizeOnIdle = true,
    summaryModel = DEFAULT_SUMMARY_MODEL,
    minExchangesForSummary = DEFAULT_MIN_EXCHANGES,
    idleDebounceMs = DEFAULT_IDLE_DEBOUNCE_MS,
    tier1ToolCalls = DEFAULT_TIER1_TOOL_CALLS,
    tier2ToolCalls = DEFAULT_TIER2_TOOL_CALLS,
    dedupWindowMs = DEFAULT_DEDUP_WINDOW_MS,
  } = options

  const sessionStates = new Map<string, SessionState>()
  const pendingCompactionSessions = new Set<string>()
  const pendingIdleSummaries = new Map<string, NodeJS.Timeout>()

  const getOrCreateState = (sessionID: string): SessionState => {
    let state = sessionStates.get(sessionID)
    if (!state) {
      state = {
        toolCallCount: 0,
        lastSummaryTier: null,
        lastSummaryTime: 0,
        lastSummaryToolCount: 0,
      }
      sessionStates.set(sessionID, state)
    }
    return state
  }

  const shouldSummarize = (state: SessionState, tier: SummaryTier): boolean => {
    const now = Date.now()

    if (state.lastSummaryTier === null) return true
    if (tier > state.lastSummaryTier) return true
    if (tier === state.lastSummaryTier && now - state.lastSummaryTime > dedupWindowMs) {
      return true
    }

    return false
  }

  const markSessionForSummary = (sessionID: string): void => {
    if (!client.isConfigured()) return
    if (!saveSessionSummary) return
    pendingCompactionSessions.add(sessionID)
    log("[openmemory] Marked session for compaction summary", { sessionID })
  }

  const saveStructuredMemories = async (
    sessionID: string,
    extracted: ExtractedContent,
    tier: SummaryTier
  ): Promise<void> => {
    const projectId = getUserIdForScope("project", tags)
    const tierStr = tierToString(tier)
    const timestamp = Date.now()

    if (extracted.summary.length >= 50) {
      const metadata: StructuredMemoryMetadata = {
        type: "session_summary",
        tier: tierStr,
        sessionID,
        files: extracted.files.length > 0 ? extracted.files : undefined,
        timestamp,
      }
      await client.addMemory(extracted.summary, projectId, metadata)
      log("[openmemory] Session summary saved", {
        sessionID,
        tier: tierStr,
        contentLength: extracted.summary.length,
      })
    }

    for (const decision of extracted.decisions) {
      const metadata: StructuredMemoryMetadata = {
        type: "decision",
        sessionID,
        timestamp,
      }
      await client.addMemory(decision, projectId, metadata)
    }

    if (extracted.decisions.length > 0) {
      log("[openmemory] Decisions saved", {
        sessionID,
        count: extracted.decisions.length,
      })
    }

    if (extracted.currentState.length >= 20) {
      const metadata: StructuredMemoryMetadata = {
        type: "current_state",
        sessionID,
        timestamp,
      }
      await client.addMemory(extracted.currentState, projectId, metadata)
      log("[openmemory] Current state saved", { sessionID })
    }

    const state = getOrCreateState(sessionID)
    state.lastSummaryTier = tier
    state.lastSummaryTime = timestamp
    state.lastSummaryToolCount = state.toolCallCount
  }

  const generateStructuredSummary = async (
    sessionID: string,
    tier: SummaryTier,
    conversationText?: string
  ): Promise<ExtractedContent | null> => {
    try {
      let text = conversationText
      if (!text) {
        const response = await ctx.client.session.messages({
          path: { id: sessionID },
          query: { directory: ctx.directory },
        })

        const messages = (response.data ?? response) as SessionMessage[]
        const nonSummaryMessages = messages.filter((m) => !m.info.summary)

        const exchangeCount = countExchanges(nonSummaryMessages)
        if (exchangeCount < minExchangesForSummary) {
          log("[openmemory] Session too short for summary", {
            sessionID,
            tier: SummaryTier[tier],
            exchangeCount,
          })
          return null
        }

        text = extractConversationText(nonSummaryMessages)
      }

      if (text.length < 200) {
        log("[openmemory] Conversation text too short", { sessionID, length: text.length })
        return null
      }

      const [providerID, modelID] = summaryModel.split("/")
      if (!providerID || !modelID) {
        log("[openmemory] Invalid summary model format", { summaryModel })
        return null
      }

      const createResult = await ctx.client.session.create({
        body: {
          parentID: sessionID,
          title: `openmemory-summary-${SummaryTier[tier].toLowerCase()}`,
        },
      })

      if (createResult.error) {
        log("[openmemory] Failed to create summary session", { error: createResult.error })
        return null
      }

      const summarySessionID = createResult.data.id

      await ctx.client.session.prompt({
        path: { id: summarySessionID },
        body: {
          model: { providerID, modelID },
          tools: {},
          parts: [
            { type: "text", text: STRUCTURED_PROMPT },
            { type: "text", text: `\n\nConversation:\n\n${text}` },
          ],
        },
      })

      const summaryMessages = await ctx.client.session.messages({
        path: { id: summarySessionID },
        query: { directory: ctx.directory },
      })

      const summaryMsgs = (summaryMessages.data ?? summaryMessages) as SessionMessage[]
      const assistantMsg = summaryMsgs
        .filter((m) => m.info.role === "assistant")
        .sort((a, b) => (b.info.time?.created ?? 0) - (a.info.time?.created ?? 0))[0]

      if (!assistantMsg?.parts) {
        log("[openmemory] No summary response", { sessionID })
        return null
      }

      const responseText = assistantMsg.parts
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text)
        .join("\n")
        .trim()

      return parseStructuredResponse(responseText)
    } catch (error) {
      log("[openmemory] Failed to generate structured summary", {
        sessionID,
        tier: SummaryTier[tier],
        error: String(error),
      })
      return null
    }
  }

  const handleCompactionSummary = async (sessionID: string): Promise<void> => {
    pendingCompactionSessions.delete(sessionID)

    try {
      const response = await ctx.client.session.messages({
        path: { id: sessionID },
        query: { directory: ctx.directory },
      })

      const messages = (response.data ?? response) as SessionMessage[]
      const summaryMessage = messages.find((m) => m.info.summary)

      if (!summaryMessage?.parts) {
        log("[openmemory] No compaction summary parts found", { sessionID })
        return
      }

      const summaryContent = summaryMessage.parts
        .filter((p) => p.type === "text" && p.text)
        .map((p) => p.text)
        .join("\n")
        .trim()

      if (summaryContent.length < 100) {
        log("[openmemory] Compaction summary too short", { sessionID, length: summaryContent.length })
        return
      }

      const state = getOrCreateState(sessionID)
      if (!shouldSummarize(state, SummaryTier.FULL)) {
        log("[openmemory] Skipping compaction summary (dedup)", { sessionID })
        return
      }

      const projectId = getUserIdForScope("project", tags)
      const metadata: StructuredMemoryMetadata = {
        type: "session_summary",
        tier: "FULL",
        sessionID,
        timestamp: Date.now(),
      }
      await client.addMemory(summaryContent, projectId, metadata)

      state.lastSummaryTier = SummaryTier.FULL
      state.lastSummaryTime = Date.now()
      state.lastSummaryToolCount = state.toolCallCount

      log("[openmemory] Compaction summary saved", {
        sessionID,
        contentLength: summaryContent.length,
      })
    } catch (error) {
      log("[openmemory] Failed to save compaction summary", { sessionID, error: String(error) })
    }
  }

  const handleToolCall = async (sessionID: string): Promise<void> => {
    if (!client.isConfigured()) return
    if (!saveSessionSummary) return

    const state = getOrCreateState(sessionID)
    state.toolCallCount++

    const toolsSinceLastSummary = state.toolCallCount - state.lastSummaryToolCount

    if (toolsSinceLastSummary >= tier2ToolCalls && shouldSummarize(state, SummaryTier.FULL)) {
      log("[openmemory] Tier 2 trigger: tool call threshold", {
        sessionID,
        toolCallCount: state.toolCallCount,
        threshold: tier2ToolCalls,
      })
      const extracted = await generateStructuredSummary(sessionID, SummaryTier.FULL)
      if (extracted) {
        await saveStructuredMemories(sessionID, extracted, SummaryTier.FULL)
      }
    } else if (
      toolsSinceLastSummary >= tier1ToolCalls &&
      shouldSummarize(state, SummaryTier.QUICK)
    ) {
      log("[openmemory] Tier 1 trigger: tool call threshold", {
        sessionID,
        toolCallCount: state.toolCallCount,
        threshold: tier1ToolCalls,
      })
      const extracted = await generateStructuredSummary(sessionID, SummaryTier.QUICK)
      if (extracted) {
        await saveStructuredMemories(sessionID, extracted, SummaryTier.QUICK)
      }
    }
  }

  const handleIdleSummary = async (sessionID: string): Promise<void> => {
    const state = getOrCreateState(sessionID)

    if (!shouldSummarize(state, SummaryTier.ARCHIVE)) {
      log("[openmemory] Skipping idle summary (dedup)", { sessionID })
      return
    }

    if (state.toolCallCount < minExchangesForSummary) {
      log("[openmemory] Session too short for idle summary", {
        sessionID,
        toolCallCount: state.toolCallCount,
      })
      return
    }

    log("[openmemory] Tier 3 trigger: session idle", { sessionID, toolCallCount: state.toolCallCount })
    const extracted = await generateStructuredSummary(sessionID, SummaryTier.ARCHIVE)
    if (extracted) {
      await saveStructuredMemories(sessionID, extracted, SummaryTier.ARCHIVE)
    }
  }

  const handleEvent = async (event: { type: string; properties?: unknown }): Promise<void> => {
    if (!client.isConfigured()) return

    const props = event.properties as Record<string, unknown> | undefined

    if (event.type === "message.updated") {
      const info = (props as { info?: MessageInfo })?.info
      if (!info?.sessionID) return
      if (!pendingCompactionSessions.has(info.sessionID)) return
      if (info.role !== "assistant" || !info.summary || !info.finish) return

      await handleCompactionSummary(info.sessionID)
      return
    }

    if (event.type === "session.idle" && summarizeOnIdle) {
      const sessionID = props?.sessionID as string | undefined
      if (!sessionID) return

      const existing = pendingIdleSummaries.get(sessionID)
      if (existing) {
        clearTimeout(existing)
      }

      const timeout = setTimeout(() => {
        pendingIdleSummaries.delete(sessionID)
        handleIdleSummary(sessionID)
      }, idleDebounceMs)

      pendingIdleSummaries.set(sessionID, timeout)
      return
    }

    if (event.type === "session.deleted") {
      const sessionInfo = (props as { info?: { id?: string } })?.info
      if (sessionInfo?.id) {
        sessionStates.delete(sessionInfo.id)
        pendingCompactionSessions.delete(sessionInfo.id)
        const pending = pendingIdleSummaries.get(sessionInfo.id)
        if (pending) {
          clearTimeout(pending)
          pendingIdleSummaries.delete(sessionInfo.id)
        }
      }
    }
  }

  return {
    markSessionForSummary,
    handleEvent,
    handleToolCall,
  }
}
