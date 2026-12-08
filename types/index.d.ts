export type AgentRowData = {
  id: string
  type: string
  description: string
  label: string
  status: string
  model?: string
  effort?: string | number
  startTime: number
  endTime?: number
  tokenCount: number
  contextWindowSize?: number
  usd?: number
  depth: number
}

declare module 'claude-code' {
  interface PluginState {
    'agent-progress': {
      agents: Shaped<AgentRowData[]>
      main: Shaped<{ model: string; effort?: string | number } | null>
      sessionUsd: Shaped<number | null>
    }
  }
}
