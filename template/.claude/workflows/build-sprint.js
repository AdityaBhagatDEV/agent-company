export const meta = {
  name: 'build-sprint',
  description: 'Agent company: build the owner-approved items of a board proposal on a feature branch (brief, build, test, review), never pushed',
  whenToUse: 'After the owner approves items from a board-meeting proposal. Args: {proposal, items: ["B1"], branch: "feature/x", date, root?, base?: "main", commit?: false}',
  phases: [
    { title: 'Setup', detail: 'check the working tree and create the feature branch' },
    { title: 'Build', detail: 'per item: product brief, build, QA, fixes' },
    { title: 'Review', detail: 'per item: security and CTO review, fixes' },
    { title: 'Report', detail: 'sprint report for the owner' },
  ],
}

const A = args || {}
if (!A.proposal || !Array.isArray(A.items) || A.items.length === 0 || !A.branch) {
  return 'Nothing built: pass the owner-approved {proposal, items: [ids], branch}. The owner approves items by naming them.'
}
if (!/^(feature|fix)\/[A-Za-z0-9._-]+$/.test(A.branch)) {
  return `Nothing built: branch "${A.branch}" must look like feature/<name> or fix/<name>.`
}
const ROOT = A.root || '.'
const DATE = A.date || 'undated'
const COMMIT = A.commit === true
const MAX_FIX_ROUNDS = 2
const BASE = A.base || 'main'

const ROLE = role => `You work for the agent company that builds the product in the repository at: ${ROOT}
First read .claude/agents/${role}.md (your role), docs/company/README.md (company rules) and docs/company/PROJECT.md (product, ownership, commands) there, and act as that role.
This is a build sprint on branch ${A.branch}. The owner approved these items from ${A.proposal}: ${A.items.join(', ')}.
Never push, merge, rebase, reset, switch branches or delete branches. Never contact anyone. Never put secrets in files.`

const SETUP = { type: 'object', properties: { ok: { type: 'boolean' }, branch: { type: 'string' }, notes: { type: 'string' } }, required: ['ok', 'branch', 'notes'] }
const BRIEF = {
  type: 'object',
  properties: {
    item_id: { type: 'string' },
    title: { type: 'string' },
    owner_role: { type: 'string', enum: ['backend-engineer', 'frontend-engineer', 'qa-engineer', 'security-engineer', 'devops-sre', 'product-manager', 'sales-lead', 'marketing-lead', 'customer-success', 'legal-compliance'] },
    found: { type: 'boolean', description: 'false if the item id is not in the proposal' },
    brief: { type: 'string', description: 'Implementation brief: files, steps, tests to add, docs and ADRs to update, risks, out of scope' },
    acceptance_criteria: { type: 'array', items: { type: 'string' } },
  },
  required: ['item_id', 'title', 'owner_role', 'found', 'brief', 'acceptance_criteria'],
}
const WORK = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    files_changed: { type: 'array', items: { type: 'string' } },
    checks_run: { type: 'array', items: { type: 'string' } },
    blocked: { type: 'string', description: 'Empty unless something stopped the work' },
  },
  required: ['summary', 'files_changed', 'checks_run', 'blocked'],
}
const QA = {
  type: 'object',
  properties: {
    passed: { type: 'boolean', description: 'true only if every check ran green and every criterion passed' },
    failures: { type: 'array', items: { type: 'string' } },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: { criterion: { type: 'string' }, status: { type: 'string', enum: ['passed', 'failed', 'not_verified'] }, evidence: { type: 'string' } },
        required: ['criterion', 'status', 'evidence'],
      },
    },
  },
  required: ['passed', 'failures', 'criteria'],
}
const REVIEW = {
  type: 'object',
  properties: { approve: { type: 'boolean' }, issues: { type: 'array', items: { type: 'string' } } },
  required: ['approve', 'issues'],
}

const ENGINEERING = ['backend-engineer', 'frontend-engineer', 'qa-engineer', 'security-engineer', 'devops-sre']

phase('Setup')
const setup = await agent(`${ROLE('devops-sre')}

Prepare the sprint. You may switch branches only for this one step:
1. Run git status. If any tracked file is modified or staged, stop and return ok=false with the list (untracked files are fine).
2. If branch ${A.branch} already exists, switch to it; otherwise run: git switch -c ${A.branch} ${BASE}
3. Confirm with git branch --show-current. Return ok, the branch, and notes.`,
  { label: 'setup:devops-sre', phase: 'Setup', schema: SETUP })
if (!setup || !setup.ok) return { built: [], stopped: 'Setup failed', notes: setup && setup.notes }

const results = []
// Items run one after another: they share one branch and may touch the same files.
for (const id of A.items) {
  phase('Build')
  const brief = await agent(`${ROLE('product-manager')}

Read item ${id} in ${A.proposal}. Read the code and docs it touches. Write the implementation brief for its owner role
(the role named in the proposal) and checkable acceptance criteria. If ${id} is not in the proposal, return found=false. Change no files.`,
    { label: `brief:${id}`, phase: 'Build', schema: BRIEF })
  if (!brief || !brief.found) { results.push({ id, status: 'skipped', reason: 'not found in proposal' }); continue }

  const owner = brief.owner_role
  const isCode = ENGINEERING.includes(owner)
  const criteria = brief.acceptance_criteria.map((c, i) => `${i + 1}. ${c}`).join('\n')
  const doWork = extra => agent(`${ROLE(owner)}

Build item ${id}: ${brief.title}
${isCode ? 'Change only what this item needs, with tests. Build and run the relevant tests before you finish.' : 'This item is a document or draft: write it as files under docs/ (go-to-market drafts under docs/gtm/, legal drafts under docs/legal/). Drafts only: nothing is sent or published.'}

Brief:
${brief.brief}

Acceptance criteria:
${criteria}
${extra || ''}`,
    { label: `build:${id}:${owner}`, phase: 'Build', schema: WORK })

  let work = await doWork('')
  if (!work) { results.push({ id, status: 'failed', reason: 'builder did not finish' }); continue }
  if (work.blocked) { results.push({ id, status: 'blocked', reason: work.blocked, work }); continue }

  const check = () => agent(`${ROLE('qa-engineer')}

Check item ${id}: ${brief.title}. Change no product code.
${isCode ? 'Run every build, test and format command in docs/company/PROJECT.md for the areas that changed (say plainly if one could not run, and why).' : 'Read the documents written and check them against the criteria and against what the repository really contains (no claims of features that do not exist).'}
Then check each acceptance criterion yourself with evidence. Files changed by the builder: ${work.files_changed.join(', ')}

Acceptance criteria:
${criteria}`,
    { label: `qa:${id}`, phase: 'Build', schema: QA })

  let qa = await check()
  let round = 0
  while (qa && !qa.passed && round < MAX_FIX_ROUNDS) {
    round++
    log(`${id}: QA found ${qa.failures.length} problem(s), fix round ${round}`)
    work = (await doWork(`\nQA found these problems; fix them:\n${qa.failures.join('\n')}\nCriteria not passed: ${qa.criteria.filter(c => c.status !== 'passed').map(c => c.criterion).join('; ')}`)) || work
    qa = await check()
  }

  phase('Review')
  const reviewers = isCode ? ['security-engineer', 'cto'] : ['cto', owner === 'legal-compliance' ? 'security-engineer' : 'sales-lead']
  const reviews = (await parallel(reviewers.map(r => () =>
    agent(`${ROLE(r)}

Review item ${id} (${brief.title}) as built on branch ${A.branch}: run git diff and git status, read every changed file.
Change no files. Approve, or list each issue with file and line and the fix.

Acceptance criteria:
${criteria}`,
      { label: `review:${id}:${r}`, phase: 'Review', schema: REVIEW })
      .then(v => v && { ...v, reviewer: r })
  ))).filter(Boolean)

  const issues = reviews.filter(v => !v.approve).flatMap(v => v.issues.map(i => `${v.reviewer}: ${i}`))
  if (issues.length) {
    log(`${id}: ${issues.length} review issue(s), one fix round`)
    work = (await doWork(`\nReviewers asked for these changes; make them:\n${issues.join('\n')}`)) || work
    qa = await check()
  }

  const status = qa && qa.passed ? (issues.length ? 'done after review fixes (not re-reviewed)' : 'done') : 'needs the owner: checks not green'
  let committed = false
  if (COMMIT && qa && qa.passed) {
    const c = await agent(`${ROLE('devops-sre')}

Commit item ${id} on branch ${A.branch} (confirm with git branch --show-current first; stop if it differs).
Stage only these files and the tests and docs that belong to them: ${work.files_changed.join(', ')}. Never stage .env files or secrets.
Commit message: an imperative summary under 72 characters for "${brief.title}", a body saying why (item ${id} of ${A.proposal}),
and the trailer line: Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Do not push. Return ok=true and the commit hash in notes.`,
      { label: `commit:${id}`, phase: 'Review', schema: SETUP })
    committed = !!(c && c.ok)
  }
  results.push({ id, title: brief.title, owner, status, committed, files: work.files_changed, qa, reviews })
}

phase('Report')
const report = await agent(`${ROLE('ceo')}

Write the sprint report for the owner to docs/proposals/${DATE}-sprint-report.md (change no other file): per item, what was built,
test and acceptance results (passed, failed, not verified, quoted honestly), review outcome, files changed, whether committed,
and what the owner must do (review the diff on ${A.branch}, merge, decide open questions). Then the recommended next items.
Return the report text.

Results:
${JSON.stringify(results, null, 1)}`,
  { label: 'report:ceo', phase: 'Report' })

return { branch: A.branch, results: results.map(r => ({ id: r.id, status: r.status, committed: r.committed })), report }
