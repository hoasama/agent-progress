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

// The session's totals, re-read every 2 s; `at` is set only while something runs, so timers redraw.
export type SessionData = { usd?: number; tokens?: number; window?: number; at?: number }

// The main conversation's current turn.
export type MainRun = { turnStart?: number; turnEnd?: number; tool?: string }

declare module 'claude-code' {
  interface PluginState {
    'agent-progress': {
      agents: Shaped<AgentRowData[]>
      main: Shaped<{ model: string; effort?: string | number } | null>
      session: Shaped<SessionData>
      mainRun: Shaped<MainRun>
    }
  }
}
