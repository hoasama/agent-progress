import { expect, test } from 'claude-code/testing'

import { fmtTok, modelName, withEndTimes } from '../hooks/register'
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
  expect((await ui.find({ type: 'Text', text: /🧠 Main/ }))?.text).toContain('⚡')
  expect((await ui.find({ type: 'Text', text: /lượt này/ }))?.text).toContain('🔧 Bash')
  await ui.unmount()

  await $.turn.complete({ turnId: 't1', answer: 'ok', durationMs: 1, isAborted: false, reason: 'answer' } as never)
  ui = await $.ui.mount(PANE as never)
  expect((await ui.find({ type: 'Text', text: /🧠 Main/ }))?.text).toContain('✅')
  await ui.unmount()
})
