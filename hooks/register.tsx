import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register } from 'claude-code'

import type { AgentRowData, SessionData } from '../types'

const PANE = 'agent-progress'
const TITLE = 'Agents'
const CMD = 'agent-progress'
const agents = atom({ plugin: 'agent-progress', key: 'agents' } as const, [], { shape: 'agents-3' })
const main = atom({ plugin: 'agent-progress', key: 'main' } as const, null, { shape: 'main-1' })
const session = atom({ plugin: 'agent-progress', key: 'session' } as const, {}, { shape: 'session-1' })
const mainRun = atom({ plugin: 'agent-progress', key: 'mainRun' } as const, {}, { shape: 'run-1' })

// "claude-opus-5-5[1m]" -> "Opus 5.5", "claude-opus-4-20250514" -> "Opus 4"; unknown ids pass through.
export const modelName = (id?: string) => {
  if (!id) return ''
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2})(?!\d))?(?:-\d{8})?/i.exec(id)
  if (!m || !m[1] || !m[2]) return id
  return `${m[1][0]!.toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`
}
const effortName = (e?: string | number) =>
  e === undefined ? '' : typeof e === 'number' ? `effort ${e}` : e[0]!.toUpperCase() + e.slice(1)
const modelLine = (model?: string, effort?: string | number) =>
  [modelName(model), effortName(effort)].filter(Boolean).join(' ')

// Pastel neon palette; each agent keeps one color by hashing its id.
const NEON = ['#ff9ff3', '#7efff5', '#b8ff9f', '#fff59d', '#ffb38a', '#c3a6ff', '#8ad8ff', '#ff8fab']
const colorOf = (id: string) =>
  NEON[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % NEON.length]

const TYPE_ICON: Record<string, string> = {
  Explore: '🔍', Plan: '🗺️', 'general-purpose': '🤖', review: '🧐', 'claude-code-guide': '📘',
  'web-fetch': '🌐', teammate: '🤝', antdv: '🐜', 'statusline-setup': '📟', claude: '✨',
}
const STATUS_ICON: Record<string, string> = {
  pending: '⏳', running: '⚡', waiting: '💤', idle: '💤', completed: '✅', failed: '❌', killed: '🛑',
}

const toRow = (a: AgentInfo, all: AgentInfo[]): AgentRowData => {
  let depth = 0
  for (let p = a.parentId; p && depth < 5; p = all.find(x => x.id === p)?.parentId) depth++
  return {
    id: a.id, type: a.type, description: a.description, label: a.label.split('\n')[0] ?? '',
    status: a.status, model: a.lastRequest?.model ?? a.model, effort: a.lastRequest?.effort ?? a.effort,
    startTime: a.startTime, tokenCount: a.tokenCount,
    contextWindowSize: a.contextWindowSize, usd: a.cost?.usd, depth,
  }
}

const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`
}
// 242700 -> "242.7k", 200000 -> "200k", 1000000 -> "1M"
export const fmtTok = (n: number) => {
  const [v, unit] = n >= 1e6 ? [n / 1e6, 'M'] : n >= 1000 ? [n / 1000, 'k'] : [n, '']
  return `${unit ? v.toFixed(1).replace(/\.0$/, '') : v}${unit}`
}
const contextLine = (used: number, window?: number) =>
  `context ${fmtTok(used)}${window ? ` / ${fmtTok(window)}` : ''}`
export const fmtUsd = (n?: number) =>
  n === undefined ? '–' : n === 0 ? '$0' : n < 0.01 ? '<$0.01' : `$${n.toFixed(2)}`
const isLive = (s: string) => s === 'running' || s === 'pending' || s === 'waiting'

// The API gives no end time, so stamp it the first time an agent is seen finished and keep it.
export const withEndTimes = (old: readonly AgentRowData[], rows: AgentRowData[], now: number) =>
  rows.map(r => {
    if (isLive(r.status)) return r
    return { ...r, endTime: old.find(o => o.id === r.id)?.endTime ?? now }
  })

const toggle = async ($: EngineInterface) => {
  // Close only a pane the person can see; one open behind another tab, or unplaced, is raised instead.
  const pane = (await $.ui.panes()).find(p => p.id === PANE)
  if (pane?.isShown && pane.isPlaced) {
    await $.ui.close({ id: PANE })
    return 'Agents pane closed.'
  }
  const r = await $.ui.open({ id: PANE, title: TITLE, focus: true })
  return r.isPlaced ? 'Agents pane opened.' : `Agents pane not shown: ${JSON.stringify(r)}`
}

// The button: live count, press toggles the pane.
const toggleButton = async ($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0]) => {
  const { Button, Text } = $.ui.resolve(e)
  const list = await read($, agents)
  const live = list.filter(a => isLive(a.status)).length
  return (
    <Button key="agent-progress-toggle" onPress={async () => void (await toggle($))}>
      <Text color="#7efff5">🛰️ {list.length}</Text>
      {live > 0 && <Text color="#ff9ff3"> ⚡{live}</Text>}
    </Button>
  )
}

// shortcut: module state, reset by a reload mid-turn; only decides whether the 2 s refresh redraws timers.
let isMainRunning = false

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const refresh = async () => {
      const all = await $.agent.list()
      const now = await $.clock.now()
      // Only write when something changed, so an idle pane does not redraw.
      await update($, agents, old => {
        const rows = withEndTimes(old, all.map(a => toRow(a, all)), now)
        return JSON.stringify(old) === JSON.stringify(rows) ? old : rows
      })
      const usage = await $.session.usage()
      const isBusy = isMainRunning || all.some(a => isLive(a.status))
      const snap: SessionData = {
        usd: usage.cost?.usd, tokens: usage.context.tokens, window: usage.context.window,
        ...(isBusy ? { at: now } : {}),
      }
      await update($, session, old => (JSON.stringify(old) === JSON.stringify(snap) ? old : snap))
    }
    await $.command.register({ name: CMD, description: 'Toggle the pane of agent/subagent progress and cost' })
    // The pane stays closed until the 🛰️ button (or /agent-progress) opens it.
    // A failed tick only skips one redraw; the next one 2 s later tries again.
    $.clock.every(2000, () => void refresh().catch(() => undefined))
    const model = await $.session.model()
    await update($, main, old => old ?? { model })
    return next(e)
  })

  // The main loop's steps (no agentId) carry the model and effort actually sent.
  on('turn.step', async function* ($, e, next) {
    if (!e.agentId) {
      const now = { model: e.model, effort: e.effort }
      await update($, main, old =>
        old?.model === now.model && old?.effort === now.effort ? old : now,
      )
    }
    return yield* next(e)
  })

  // The main conversation's turn: when it started and ended, and the tool it is on.
  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      isMainRunning = true
      const now = await $.clock.now()
      await update($, mainRun, () => ({ turnStart: now }))
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (!e.agentId) await update($, mainRun, old => ({ ...old, tool: e.tool }))
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) {
      isMainRunning = false
      const now = await $.clock.now()
      await update($, mainRun, old => ({ turnStart: old.turnStart, turnEnd: now }))
    }
    return next(e)
  })

  on('command.run', { command: CMD }, async $ => ({ text: await toggle($) }))

  // Our own band row: the fallback when the list hook below is refused.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) =>
    e.props.hasSurvey ? next(e) : toggleButton($, e),
  )

  // Move the button to the right end of the band (after the other mods' rows, e.g. "Details").
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isCollapsed) return next(e)
    const others = e.props.rows.filter(r => r.plugin !== 'agent-progress')
    if (others.length === e.props.rows.length) return next(e)
    const { Box } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" alignItems="center">
        <Box flexDirection="column" flexGrow={1}>
          {await next({ ...e, props: { ...e.props, rows: others } })}
        </Box>
        {await toggleButton($, e)}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, agents)
    const mainInfo = await read($, main)
    const s = await read($, session)
    const run = await read($, mainRun)
    const now = s.at ?? (await $.clock.now())
    const agentUsd = list.reduce((sum, a) => sum + (a.usd ?? 0), 0)
    const live = list.filter(a => isLive(a.status)).length
    // Finished agents fold into the summary line; only running and failed ones get a row.
    const done = list.filter(a => a.status === 'completed').length
    const shown = list.filter(a => a.status !== 'completed')
    const isRunning = run.turnStart !== undefined && run.turnEnd === undefined
    const mainModel = mainInfo ? modelLine(mainInfo.model, mainInfo.effort) : ''
    const M = '#c3a6ff'
    const Y = '#fff59d'

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text wrap="truncate-end">
            <Text bold color={M}>🧠 {mainModel || 'Main'}</Text>{' '}
            {run.turnStart === undefined ? '💤' : isRunning ? '⚡' : '✅'}
            {run.turnStart !== undefined && (
              <Text dimColor>
                {' '}⏱ {fmtTime((run.turnEnd ?? now) - run.turnStart)}
                {isRunning && run.tool ? ` · 🔧 ${run.tool}` : ''}
              </Text>
            )}
          </Text>
          <Text wrap="truncate-end">
            {s.tokens !== undefined && s.window ? (
              <Text dimColor>{contextLine(s.tokens, s.window)} · </Text>
            ) : null}
            <Text color={Y}>💰 {fmtUsd(s.usd)}</Text>
          </Text>
        </Box>
        {list.length > 0 && (
          <Box flexDirection="column">
            <Text bold color="#7efff5" wrap="truncate-end">
              🛰️ {live} đang chạy{done ? ` · ✅ ${done} xong` : ''} · <Text color={Y}>💰 {fmtUsd(agentUsd)}</Text>
            </Text>
            {shown.map(a => {
              const c = colorOf(a.id)
              const model = a.model ? modelLine(a.model, a.effort) : ''
              // One line per agent, a colored ▌ edge; the long live label goes last so truncation cuts it first.
              return (
                <Box flexDirection="column" marginLeft={a.depth * 2}>
                  <Text wrap="truncate-end">
                    <Text color={c}>▌ </Text>
                    {isLive(a.status) ? '' : `${STATUS_ICON[a.status] ?? '•'} `}{TYPE_ICON[a.type] ?? '🧩'}{' '}
                    <Text color={c} bold>{a.description || a.type}</Text>
                    <Text dimColor>
                      {' '}· ⏱ {fmtTime((a.endTime ?? now) - a.startTime)} · {fmtTok(a.tokenCount)}{model ? ` · ${model}` : ''}
                      {isLive(a.status) && a.label !== '' && a.label !== a.description ? ` · 💬 ${a.label}` : ''}
                    </Text>
                  </Text>
                </Box>
              )
            })}
          </Box>
        )}
      </Box>
    )
  })
}
