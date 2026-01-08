import * as fs from "fs"
import * as os from "os"
import * as path from "path"

const logFile = path.join(os.tmpdir(), "oh-my-opencode.log")
const MAX_LOG_SIZE = 5 * 1024 * 1024

let rotationChecked = false

function checkRotation(): void {
  if (rotationChecked) return
  rotationChecked = true
  try {
    const stats = fs.statSync(logFile)
    const fileDate = stats.mtime.toDateString()
    const today = new Date().toDateString()
    if (fileDate !== today || stats.size > MAX_LOG_SIZE) {
      fs.writeFileSync(logFile, `[${new Date().toISOString()}] Log rotated (previous: ${stats.size} bytes from ${fileDate})\n`)
    }
  } catch {
  }
}

export function log(message: string, data?: unknown): void {
  try {
    checkRotation()
    const timestamp = new Date().toISOString()
    const logEntry = `[${timestamp}] ${message} ${data ? JSON.stringify(data) : ""}\n`
    fs.appendFileSync(logFile, logEntry)
  } catch {
  }
}

export function getLogFilePath(): string {
  return logFile
}
