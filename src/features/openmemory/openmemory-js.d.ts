declare module "openmemory-js/dist/core/memory" {
  export interface MemoryOptions {
    user_id?: string
    tags?: string[]
    [key: string]: unknown
  }

  export interface MemorySearchOptions {
    user_id?: string
    limit?: number
    sectors?: string[]
    startTime?: number
    endTime?: number
  }

  export interface MemoryResult {
    id: string
    content: string
    score?: number
    primary_sector?: string
    sectors?: string[]
    salience?: number
    tags?: string[]
    meta?: Record<string, unknown>
    created_at?: string
    last_seen_at?: string
  }

  export interface AddMemoryResult {
    id: string
    primary_sector: string
    sectors: string[]
  }

  export class Memory {
    default_user: string | null

    constructor(user_id?: string)

    add(content: string, opts?: MemoryOptions): Promise<AddMemoryResult>

    get(id: string): Promise<MemoryResult | null>

    search(query: string, opts?: MemorySearchOptions): Promise<MemoryResult[]>

    delete_all(user_id?: string): Promise<void>

    wipe(): Promise<void>

    source(name: string): Promise<unknown>
  }
}

declare module "openmemory-js" {
  export interface MemoryOptions {
    user_id?: string
    tags?: string[]
    [key: string]: unknown
  }

  export interface MemorySearchOptions {
    user_id?: string
    limit?: number
    sectors?: string[]
    startTime?: number
    endTime?: number
  }

  export interface MemoryResult {
    id: string
    content: string
    score?: number
    primary_sector?: string
    sectors?: string[]
    salience?: number
    tags?: string[]
    meta?: Record<string, unknown>
    created_at?: string
    last_seen_at?: string
  }

  export interface AddMemoryResult {
    id: string
    primary_sector: string
    sectors: string[]
  }

  export class Memory {
    default_user: string | null

    constructor(user_id?: string)

    add(content: string, opts?: MemoryOptions): Promise<AddMemoryResult>

    get(id: string): Promise<MemoryResult | null>

    search(query: string, opts?: MemorySearchOptions): Promise<MemoryResult[]>

    delete_all(user_id?: string): Promise<void>

    wipe(): Promise<void>

    source(name: string): Promise<unknown>
  }
}
