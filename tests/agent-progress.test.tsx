import { expect, test } from 'claude-code/testing'

import { fmtTok, fmtUsd, modelName, withEndTimes } from '../hooks/register'
import type { AgentRowData } from '../types'

test('model ids read as short names', async () => {
  expect(modelName('claude-opus-5-5')).toBe('Opus 5.5')
  expect(modelName('claude-sonnet-5-5[1m]')).toBe('Sonnet 5.5')
  expect(modelName('claude-haiku-4-5-20251001')).toBe('Haiku 4.5')
  expect(modelName('claude-opus-4-20250514')).toBe('Opus 4')
  expect(modelName('gpt-x')).toBe('gpt-x')
  expect(modelName(undefined)).toBe('')
})

test('token counts read short', async () => {
  expect(fmtTok(950)).toBe('950')
  expect(fmtTok(242700)).toBe('242.7k')
  expect(fmtTok(200000)).toBe('200k')
  expect(fmtTok(1000000)).toBe('1M')
})

const row = (status: string, endTime?: number): AgentRowData => ({
  id: 'a1', type: 'Explore', description: 'd', label: '', status,
  startTime: 1000, tokenCount: 0, depth: 0, ...(endTime === undefined ? {} : { endTime }),
})

test('a finished agent keeps the end time it was first seen with', async () => {
  expect(withEndTimes([], [row('running')], 5000)[0]?.endTime).toBe(undefined)
  const first = withEndTimes([row('running')], [row('completed')], 17000)
  expect(first[0]?.endTime).toBe(17000)
  const later = withEndTimes(first, [row('completed')], 600000)
  expect(later[0]?.endTime).toBe(17000)
})

test('the button moves to the end of the band, other rows kept', async $ => {
  const textRow = (plugin: string, text: string) => ({
    plugin,
    tree: { type: 'Text', props: {}, children: [text] },
  })
  const ui = await $.ui.mount({
    plugin: 'agent-progress',
    component: 'AbovePromptList',
    surface: 'desktop',
    props: {
      rows: [textRow('ponytail', 'Details'), textRow('agent-progress', 'old row')],
      hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 4 }, view: {},
    },
  } as never)

  expect((await ui.find({ type: 'Text', text: /Details/ }))?.text).toBe('Details')
  expect(await ui.find({ type: 'Text', text: /old row/ })).toBe(undefined)
  expect((await ui.find({ type: 'Button', key: 'agent-progress-toggle' }))?.key).toBe('agent-progress-toggle')
  await ui.unmount()
})

test('the band button opens the pane, then closes it', async ($, on) => {
  let isOpen = false
  on('ui.panes', () => ({ value: isOpen ? [{ id: 'agent-progress', title: 'Agents', isShown: true, isFocused: false, isPlaced: true }] : [] }))
  on('ui.open', () => {
    isOpen = true
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    isOpen = false
    return { value: undefined }
  })

  const ui = await $.ui.mount({
    plugin: 'agent-progress',
    component: 'AbovePrompt',
    surface: 'desktop',
    props: { hasSurvey: false, isCollapsed: false },
  } as never)

  await ui.press({ key: 'agent-progress-toggle' })
  expect(isOpen).toBe(true)
  await ui.press({ key: 'agent-progress-toggle' })
  expect(isOpen).toBe(false)
  await ui.unmount()
})

test('a pane open behind another tab is raised, not closed', async ($, on) => {
  let opens = 0
  let closes = 0
  on('ui.panes', () => ({ value: [{ id: 'agent-progress', title: 'Agents', isShown: false, isFocused: false, isPlaced: true }] }))
  on('ui.open', () => {
    opens++
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    closes++
    return { value: undefined }
  })

  const ui = await $.ui.mount({
    plugin: 'agent-progress',
    component: 'AbovePrompt',
    surface: 'desktop',
    props: { hasSurvey: false, isCollapsed: false },
  } as never)

  await ui.press({ key: 'agent-progress-toggle' })
  expect(opens).toBe(1)
  expect(closes).toBe(0)
  await ui.unmount()
})

const PANE = {
  plugin: 'agent-progress', component: 'Pane', requestId: 'agent-progress', surface: 'desktop',
  props: { title: 'Agents', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

test('the Main card shows the running turn and its tool, then done', async ($, on) => {
  on('clock.now', () => ({ value: 1000 }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', (_, e) => ({ text: e.answer }) as never)

  await $.turn.start({ text: 'hi', turnId: 't1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)

  let ui = await $.ui.mount(PANE as never)
  expect(await mainLine(ui)).toContain('⚡')
  expect(await mainLine(ui)).toContain('🔧 Bash')
  await ui.unmount()

  await $.turn.complete({ turnId: 't1', answer: 'ok', durationMs: 1, isAborted: false, reason: 'answer' } as never)
  ui = await $.ui.mount(PANE as never)
  expect(await mainLine(ui)).toContain('✅')
  await ui.unmount()
})

// The whole first line of the pane (findAll also returns its nested parts).
const mainLine = async (ui: { findAll: (q: { type: string; text: RegExp }) => Promise<{ text: string }[]> }) =>
  (await ui.findAll({ type: 'Text', text: /^🧠/ })).map(t => t.text).sort((a, b) => b.length - a.length)[0]

test('cost reads short', async () => {
  expect(fmtUsd(undefined)).toBe('–')
  expect(fmtUsd(0)).toBe('$0')
  expect(fmtUsd(0.004)).toBe('<$0.01')
  expect(fmtUsd(9.844)).toBe('$9.84')
})

test('a new session leaves the pane closed', async ($, on) => {
  let opens = 0
  on('command.register', () => ({ value: { command: 'agent-progress' } }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.every', () => ({ value: undefined }) as never)
  on('ui.open', () => {
    opens++
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(opens).toBe(0)
})

test('a running agent is one row plus what it does; a finished one folds into the summary', async ($, on) => {
  const agent = {
    id: 'a1', type: 'Explore', description: 'List files', label: 'Reading README', status: 'running',
    taskStatus: 'running', kind: 'local_agent', startTime: 1000, cwd: '/', model: 'claude-haiku-4-5',
    contextWindowSize: 200000, tokenCount: 12300, tokenSamples: [], hasRow: false, cost: { usd: 0.012 },
  }
  const finished = { ...agent, id: 'a2', description: 'Old job', status: 'completed', taskStatus: 'completed' }
  on('command.register', () => ({ value: { command: 'agent-progress' } }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.every', () => ({ value: undefined }) as never)
  on('clock.now', () => ({ value: 17000 }))
  on('agent.list', () => ({ value: [agent, finished] }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1, window: 2 }, rateLimits: [] } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (let i = 0; i < 20; i++) await Promise.resolve()

  const ui = await $.ui.mount(PANE as never)
  // findAll also returns the nested ▌ Text alone; keep the whole rows.
  const rows = (await ui.findAll({ type: 'Text', text: /^▌/ })).filter(t => t.text.trim().length > 1)
  expect(rows.length).toBe(1)
  expect(rows[0]?.text).toContain('List files')
  expect(rows[0]?.text).toContain('⏱ 16s')
  expect(rows[0]?.text).toContain('Haiku 4.5')
  expect(rows[0]?.text).toContain('12.3k')
  expect(rows[0]?.text).toContain('Reading README')
  expect(rows[0]?.text).not.toContain('█')
  expect(rows[0]?.text).not.toContain('$')
  expect(await ui.find({ type: 'Text', text: /Old job/ })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /đang chạy/ }))?.text).toContain('✅ 1 xong')
  await ui.unmount()
})
