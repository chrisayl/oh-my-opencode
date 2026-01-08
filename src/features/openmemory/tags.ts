import { createHash } from "crypto"
import { execSync } from "child_process"
import type { MemoryTags } from "./types"

/**
 * Generate user and project scoped memory tags.
 * Uses SHA256 hashing to create unique identifiers for:
 * - User: based on git email (cross-project)
 * - Project: based on directory path (project-specific)
 */
export function getMemoryTags(directory: string): MemoryTags {
  // Get git user email for user-scoped memories
  let gitEmail = "unknown-user"
  try {
    gitEmail = execSync("git config user.email", {
      encoding: "utf-8",
      cwd: directory,
      stdio: ["pipe", "pipe", "pipe"],
    }).trim()
  } catch {
    // Fallback to system user if git not configured
    gitEmail = process.env.USER ?? process.env.USERNAME ?? "unknown-user"
  }

  const userHash = createHash("sha256")
    .update(gitEmail)
    .digest("hex")
    .slice(0, 16)

  const projectHash = createHash("sha256")
    .update(directory)
    .digest("hex")
    .slice(0, 16)

  return {
    user: `opencode_user_${userHash}`,
    project: `opencode_project_${projectHash}`,
  }
}

/**
 * Get user ID for a given scope and tags
 */
export function getUserIdForScope(
  scope: "user" | "project",
  tags: MemoryTags
): string {
  return scope === "user" ? tags.user : tags.project
}
