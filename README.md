# agent-progress

A Claude Code mod that shows what your agents and subagents are doing, in a pane beside the chat.

- Two lines on top follow the main conversation: model and effort (for example `Opus 5.5 Medium`), whether a turn runs (⚡ / ✅), how long it has run and the tool it is on, the context used (`context 242.7k / 1M`) and the session's cost. They redraw every 2 s while something runs.
- A summary line: how many agents run, how many finished, and what they cost together. Finished agents fold into it.
- One line per running or failed subagent, in its own pastel-neon color, with icons for its status (⏳ ⚡ 💤 ❌ 🛑) and type (🔍 Explore, 🗺️ Plan, 🤖 general-purpose, ...), its time, tokens and model, and, while it works, what it is doing now.
- The pane starts closed. A 🛰️ button at the end of the band above the prompt shows the agent count (⚡ for running ones) and opens or closes it. `/agent-progress` does the same.

The mod only reads what Claude Code already tracks and draws it. It makes no model calls and adds nothing to the prompt, so it costs no tokens. Costs are the same estimates `/cost` shows.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install agent-progress --marketplace hoasama/agent-progress
```

From a shell:

```
claude plugin install agent-progress --marketplace hoasama/agent-progress
```

Answer `y` to add the marketplace, then pick a scope (the user scope loads it in every session).

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `hoasama/agent-progress`, then Add plugin.

## Develop

```
claude plugin validate .
claude plugin test .
```

## License

MIT
