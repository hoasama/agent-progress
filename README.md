# agent-progress

A Claude Code mod that shows what your agents and subagents are doing, in a pane beside the chat.

- One card per subagent, each in its own pastel-neon color, with an icon for its type (🔍 Explore, 🗺️ Plan, 🤖 general-purpose, ...) and its status (⏳ ⚡ 💤 ✅ ❌ 🛑).
- Each card shows the model and effort (for example `Opus 5.5 Medium`), the time it ran, what it is doing now, a context bar (`context 12.3k / 200k`) and its cost.
- A Main card on top follows the main conversation: model and effort, whether a turn runs (⚡ / ✅), how long it has run and the tool it is on, its context bar and the session's cost. It redraws every 2 s while something runs.
- Below it: how many agents run and what they cost together.
- A 🛰️ button at the end of the band above the prompt shows the agent count (⚡ for running ones) and opens or closes the pane. `/agent-progress` does the same.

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
