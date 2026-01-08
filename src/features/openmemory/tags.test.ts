import { describe, test, expect, beforeEach, afterEach } from "bun:test"
import { getMemoryTags, getUserIdForScope } from "./tags"

describe("openmemory/tags", () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  describe("getMemoryTags", () => {
    test("should generate consistent user hash for same directory", () => {
      // #given
      const directory = "/test/project"

      // #when
      const tags1 = getMemoryTags(directory)
      const tags2 = getMemoryTags(directory)

      // #then
      expect(tags1.user).toBe(tags2.user)
      expect(tags1.project).toBe(tags2.project)
    })

    test("should generate different project hashes for different directories", () => {
      // #given
      const dir1 = "/test/project1"
      const dir2 = "/test/project2"

      // #when
      const tags1 = getMemoryTags(dir1)
      const tags2 = getMemoryTags(dir2)

      // #then
      expect(tags1.project).not.toBe(tags2.project)
    })

    test("should prefix user tag with opencode_user_", () => {
      // #given
      const directory = "/test/project"

      // #when
      const tags = getMemoryTags(directory)

      // #then
      expect(tags.user).toMatch(/^opencode_user_[a-f0-9]{16}$/)
    })

    test("should prefix project tag with opencode_project_", () => {
      // #given
      const directory = "/test/project"

      // #when
      const tags = getMemoryTags(directory)

      // #then
      expect(tags.project).toMatch(/^opencode_project_[a-f0-9]{16}$/)
    })

    test("should use USER env var as fallback when git email unavailable", () => {
      // #given
      process.env.USER = "testuser"
      const directory = "/nonexistent/path"

      // #when
      const tags = getMemoryTags(directory)

      // #then
      expect(tags.user).toMatch(/^opencode_user_/)
    })
  })

  describe("getUserIdForScope", () => {
    test("should return user tag for user scope", () => {
      // #given
      const tags = { user: "opencode_user_abc123", project: "opencode_project_def456" }

      // #when
      const userId = getUserIdForScope("user", tags)

      // #then
      expect(userId).toBe("opencode_user_abc123")
    })

    test("should return project tag for project scope", () => {
      // #given
      const tags = { user: "opencode_user_abc123", project: "opencode_project_def456" }

      // #when
      const userId = getUserIdForScope("project", tags)

      // #then
      expect(userId).toBe("opencode_project_def456")
    })
  })
})
