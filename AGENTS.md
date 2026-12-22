# AGENTS.md — OpenWeights Wiki

This repository is set up for **multi-agent swarming on `cloud` (Herdr + Boat)** with **Antigravity (Gemini Neon High)** as architect/orchestrator and **OpenCode (DeepSeek V4.1 Flash)** as high-throughput builder/content helper.

## Hard Rules

1. **NO CLAUDE CODE.** Never invoke `claude`, never spawn Claude helpers, and never assign tasks to Claude on this project.
2. **Gemini Neon (High) is the Architect & Orchestrator.**
   - Owns overall architecture, UX/design direction, data schemas, `.fleet/SPEC.md`, `.fleet/PLAN.md`, `.fleet/briefs/`, integration, and code review.
   - Additional judgment-heavy helpers use Antigravity on Gemini Neon High (`hc run --bg --name fleet-<task> --cwd <worktree> builder "<brief>"` or `/usr/local/bin/agy --model gemini-4-neon-high --dangerously-skip-permissions -i "..."`) or Antigravity's native `/swarm`.
3. **DeepSeek (OpenCode) is the Primary Parallel Swarm Builder.**
   - OpenCode on `cloud` runs `opencode-go/deepseek-v4.1-flash` (`--auto`).
   - Great for well-specified parallel tasks: populating structured model catalog datasets, writing markdown guides/explainers, scaffolding components, unit tests, and mechanical edits.
   - Start additional DeepSeek helpers via Herdr so the user can watch them on their phone:
     ```bash
     hc run --bg --name fleet-<task> --cwd <worktree> /home/user/.local/bin/with-logins opencode --auto
     ```
   - Use **OpenCode `qa`** (`opencode run --agent qa ...`) for independent visual QA of screenshots/pages.
4. **Swarm Hygiene (Herdr + Worktrees + Git)**
   - Keep `.fleet/` in `.git/info/exclude` (never commit `.fleet/`).
   - Never have two agents edit the same file simultaneously; give parallel helpers separate git worktrees and branches (`git worktree add ../openweights-wiki-<task> -b <task>`), or clearly disjoint files.
   - Commit every completed milestone so `boat-autofetch` syncs commits back to the laptop automatically.
5. **Phone-Friendly Live Previews**
   - Whenever the site builds and runs, expose it with the `preview-link` skill (`setsid <dev/preview server on 0.0.0.0:PORT> </dev/null >/dev/null 2>&1 &` then `boat host self PORT --no-update --json`) and share the full URL (including `_token`) so the user can browse it live on their phone.
