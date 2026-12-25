---
description: Git workflow for solo developer — commits, PRs, and branch hygiene
---

# Git (Solo Developer)

- Never run `git commit`, `push`, `tag`, `rebase`, `reset --hard`, `push --force`, or `git config` unless the developer explicitly asks.
- When asked to commit or open a PR:
  1. Run `git status` and review the diff; summarize what will be included.
  2. Propose a clear commit message explaining *why*, keeping one logical change per commit.
  3. Never commit `.env`, `.env.local`, or secret material.
- For PRs, use `gh` with a summary and test plan; do not merge unless explicitly instructed.
