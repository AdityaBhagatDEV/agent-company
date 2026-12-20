export const meta = {
  name: 'board-meeting',
  description: 'Agent company: each department writes a memo, CTO/CFO/Sales cross-examine, the CEO writes a ranked next-version proposal',
  whenToUse: 'Deciding what the product should do next, and how it earns money. Args: {date: "YYYY-MM-DD", root?: repo path, focus?: topic, departments?: [roles]}',
  phases: [
    { title: 'Department memos', detail: 'each department reads the repo and the market, one memo each' },
    { title: 'Cross-examination', detail: 'CTO on effort, CFO on money, Sales on whether customers pay' },
    { title: 'CEO decision', detail: 'ranked proposal written to docs/proposals/' },
  ],
}

const A = args || {}
const ROOT = A.root || '.'
const DATE = A.date || 'undated'
const FOCUS = A.focus ? `\nThe owner asked the board to focus on: ${A.focus}\n` : ''
const OUT = `docs/proposals/${DATE}-board-meeting.md`

const COMMON = role => `You work for the agent company that builds the product in the repository at: ${ROOT}
First read .claude/agents/${role}.md (your role), docs/company/README.md (company rules) and docs/company/PROJECT.md
(the product, customers, key documents, who owns what, commands) in that repository, and act as that role.
Then read what your role needs: the status, plans and decision records PROJECT.md lists, git log, and the code your role owns.
${FOCUS}
This is a board meeting: do NOT change any file. Cite file paths for claims about the code and public URLs for claims about the market.
Label every estimate as an assumption. Never contact anyone. Never put personal data or secrets in web searches.
The goal of the meeting: decide what the product does next so that it reaches paying customers soon, safely.`

const PROPOSAL = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    why: { type: 'string' },
    evidence: { type: 'array', items: { type: 'string' } },
    effort: { type: 'string', enum: ['S', 'M', 'L', 'XL'] },
    revenue_impact: { type: 'string' },
    risk_if_skipped: { type: 'string' },
  },
  required: ['title', 'why', 'evidence', 'effort', 'revenue_impact', 'risk_if_skipped'],
}
const MEMO = {
  type: 'object',
  properties: {
    role: { type: 'string' },
    summary: { type: 'string', description: 'Five sentences at most: the state of your area and what matters most' },
    proposals: { type: 'array', items: PROPOSAL, description: 'Your top three to five proposals, most important first' },
    concerns: { type: 'array', items: { type: 'string' } },
    questions_for_owner: { type: 'array', items: { type: 'string' } },
  },
  required: ['role', 'summary', 'proposals', 'concerns', 'questions_for_owner'],
}
const REVIEW = {
  type: 'object',
  properties: {
    role: { type: 'string' },
    assessments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          from_role: { type: 'string' },
          verdict: { type: 'string', enum: ['support', 'modify', 'merge', 'oppose'] },
          notes: { type: 'string' },
        },
        required: ['title', 'from_role', 'verdict', 'notes'],
      },
    },
    overall: { type: 'string' },
  },
  required: ['role', 'assessments', 'overall'],
}
const DECISION = {
  type: 'object',
  properties: {
    proposal_path: { type: 'string' },
    headline: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, title: { type: 'string' }, owner_role: { type: 'string' }, effort: { type: 'string' }, why: { type: 'string' } },
        required: ['id', 'title', 'owner_role', 'effort', 'why'],
      },
    },
    deferred: { type: 'array', items: { type: 'string' } },
    questions_for_owner: { type: 'array', items: { type: 'string' } },
  },
  required: ['proposal_path', 'headline', 'items', 'deferred', 'questions_for_owner'],
}

const ALL = [
  { role: 'cto', brief: 'Architecture, feasibility, technical debt that blocks revenue, drift between code and plans.' },
  { role: 'cfo', brief: 'Pricing (research comparable products), cost to serve, a 12-month forecast, which work earns money first.' },
  { role: 'product-manager', brief: 'Shortest path from what exists to something customers pay for; the features real users need most.' },
  { role: 'backend-engineer', brief: 'State of the backend areas you own; gaps and what each costs to build.' },
  { role: 'frontend-engineer', brief: 'State of the user interface you own; usability gaps that would lose a customer.' },
  { role: 'qa-engineer', brief: 'Test coverage and gaps, CI health, quality risks for a paying customer.' },
  { role: 'security-engineer', brief: 'What stops a paid launch: threat model, auth, isolation, secrets, supply chain, AI safety.' },
  { role: 'sales-lead', brief: 'Ideal customer, the offer, objections and what must be built to answer them, how to get the first paying customers.' },
  { role: 'marketing-lead', brief: 'Positioning against competitors (research them), the five-minute demo, the launch story.' },
  { role: 'customer-success', brief: 'First-run experience for a new customer (walk it through the docs), pilot programme, time to first value.' },
  { role: 'devops-sre', brief: 'Deploy, backups and restore, monitoring, hosting options and their cost, CI; operational gaps.' },
  { role: 'legal-compliance', brief: 'Legal documents needed before the first paid customer, privacy-law roles, licences of dependencies and models, code ownership.' },
]
const DEPARTMENTS = Array.isArray(A.departments) && A.departments.length ? ALL.filter(d => A.departments.includes(d.role)) : ALL
if (DEPARTMENTS.length < ALL.length) log(`Departments left out by request: ${ALL.filter(d => !DEPARTMENTS.includes(d)).map(d => d.role).join(', ')}`)

phase('Department memos')
log(`Board meeting ${DATE}: ${DEPARTMENTS.length} departments writing memos`)
const memos = (await parallel(DEPARTMENTS.map(d => () =>
  agent(`${COMMON(d.role)}

Your memo covers: ${d.brief}
Return your memo: a short summary, your top three to five proposals (each with evidence, effort S/M/L/XL, revenue impact, risk if skipped),
your concerns, and questions only the owner can answer.`,
    { label: `memo:${d.role}`, phase: 'Department memos', schema: MEMO })
    .then(m => m && { ...m, role: d.role })
))).filter(Boolean)

const missing = DEPARTMENTS.filter(d => !memos.some(m => m.role === d.role))
if (missing.length) log(`No memo from: ${missing.map(d => d.role).join(', ')}`)
const memoText = JSON.stringify(memos, null, 1)

phase('Cross-examination')
const REVIEWERS = [
  { role: 'cto', lens: 'Is each proposal feasible, is the effort right, does it respect the never-cut list, which proposals duplicate or depend on each other?' },
  { role: 'cfo', lens: 'What does each proposal earn or save, and when? Which earn nothing in the next 90 days? What is the cheapest route to revenue?' },
  { role: 'sales-lead', lens: 'Would a customer pay for this or sign sooner because of it? Which proposals answer the objections that lose deals?' },
]
const reviews = (await parallel(REVIEWERS.map(r => () =>
  agent(`${COMMON(r.role)}

You are cross-examining every department's proposals. Your lens: ${r.lens}
Be blunt and specific; check claims against the repository where they matter. Give a verdict on every proposal
(support, modify, merge with another, oppose) with notes, then an overall view.

The memos:
${memoText}`,
    { label: `review:${r.role}`, phase: 'Cross-examination', schema: REVIEW })
))).filter(Boolean)

phase('CEO decision')
const decision = await agent(`${COMMON('ceo')}

You are closing the board meeting. You may now write exactly one file: ${OUT} (create docs/proposals/ if needed). Change nothing else.

Write the proposal for the owner, in Markdown, with these sections:
1. Decision in one paragraph.
2. Where we stand (short, with the evidence that matters).
3. Path to revenue: who pays, the offer and price (assumptions labelled), what must be true, when.
4. Build-ready backlog, ranked: a table, then for each item B1, B2, ...: title, owner role (one of the agent names in
   .claude/agents/), effort, why, acceptance criteria (checkable), out of scope. Split anything larger than L.
5. Go-to-market actions (drafts the agents can write; what only the owner can do).
6. 90-day plan in three 30-day blocks.
7. Deferred, each with why and what would bring it back.
8. Risks: the three biggest and how each is watched.
9. Dissent: where departments disagreed and why you decided as you did.
10. Questions for the owner.
11. How to approve: "run the build-sprint workflow with {proposal: '${OUT}', items: [ids], branch: 'feature/...', date: 'YYYY-MM-DD'}".

Department memos:
${memoText}

Cross-examination:
${JSON.stringify(reviews, null, 1)}

Return the structured summary of what you wrote (proposal_path = ${OUT}).`,
  { label: 'decision:ceo', phase: 'CEO decision', schema: DECISION })

return { decision, memos: memos.length, reviews: reviews.length, missing: missing.map(d => d.role) }
