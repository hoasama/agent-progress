# agent-progress

A Claude Code mod that shows what your agents and subagents are doing, in a pane beside the chat.

- One card per subagent, each in its own pastel-neon color, with an icon for its type (🔍 Explore, 🗺️ Plan, 🤖 general-purpose, ...) and its status (⏳ ⚡ 💤 ✅ ❌ 🛑).
- Each card shows the model and effort (for example `Opus 5.5 Medium`), the time it ran, what it is doing now, a token bar and its cost.
- The header shows the main conversation's model and effort, how many agents run, and the session's and the agents' cost.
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
