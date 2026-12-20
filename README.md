# Agent company for Claude Code

A ready-made company of 15 Claude Code agents (CEO, CTO, CFO, product, engineering, QA, security, sales,
marketing, customer success, DevOps, legal, and an AI office) plus three workflows. Together they decide what
a product should do next to earn money, build what the owner approves, and check what that cost in tokens.

- **Board meeting**: 12 departments write memos, the CTO, CFO and sales lead cross-examine them, and the CEO writes
  a ranked, build-ready proposal.
- **Build sprint**: the approved items are built on a feature branch. For each item there is a brief, then the
  build, tests, a QA check of the acceptance criteria, then security and CTO review. Nothing is pushed or merged.
- **AI office review**: tokens, time and cost per agent, whether the spending was worth it, and prompt fixes.

The agents only propose. The owner approves every plan and merges every change. Sales, marketing and legal write
drafts and never send anything.

## Install into a project

```powershell
./install.ps1 -Target C:\path\to\your-project
```

This copies:

| From `template/` | To the project | What |
|---|---|---|
| `.claude/agents/*.md` | `.claude/agents/` | The 15 roles |
| `.claude/workflows/*.js` | `.claude/workflows/` | board-meeting, build-sprint, ai-office-review |
| `docs/company/README.md` | `docs/company/` | Org chart and the rules every agent follows |
| `docs/company/PROJECT.md` | `docs/company/` | **The project profile, for you to fill in** |

Existing files are kept unless you pass `-Force`, and `PROJECT.md` is never overwritten.

## Then

1. Fill in `docs/company/PROJECT.md`: the product, its customers, key documents, which folders each engineer owns,
   the build and test commands, and the never-cut list. The agents are only as good as this file.
2. In Claude Code, in the project, ask: *run the board-meeting workflow with {"date": "YYYY-MM-DD"}*.
3. Read `docs/proposals/<date>-board-meeting.md` and approve items by naming them in a build sprint.
4. After any run, ask for the ai-office-review workflow with the run's output file.

## Cost

A full board meeting is 16 agents. On one mid-sized repository it used about 1.8 million tokens and about 11 minutes.
For a narrow question, pass `"departments": [...]` to run only the roles you need, and use the AI office review to
see where tokens went.

## Requirements

Claude Code with the Workflow tool, and a Git repository for build sprints.
