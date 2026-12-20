# Project profile

Every agent reads this file first. Fill it in for your project; keep it short and true. Replace each `<...>`.

## The product

- **Name:** <product name>
- **What it does, in two sentences:** <...>
- **Stage:** <idea / prototype / pilots / paying customers / growth>
- **Business model today or planned:** <subscriptions, licences, services, ...>
- **Markets and the laws that apply:** <countries; for example India (DPDP Act), EU (GDPR)>

## Customers

- **Who pays:** <...>
- **Who uses it:** <...>
- **Evidence we have about them (interviews, pilots, sales):** <... or "none yet">

## Key documents

| What | Where |
|---|---|
| Overview and status | <README.md> |
| Plans and roadmap | <docs/plans/> |
| Decision records | <docs/adr/> |
| Contributing rules | <CONTRIBUTING.md> |
| Security policy and threat model | <SECURITY.md, docs/threat-model/> |
| Sales and pitch material | <...> |

## Who owns what in the code

| Role | Areas (folders) |
|---|---|
| backend-engineer | <src/Api, src/Services, ...> |
| frontend-engineer | <web/, app/, ...> |
| qa-engineer | <tests/, CI test jobs> |
| devops-sre | <.github/workflows, infrastructure/, deploy/> |
| security-engineer | <threat model, auth, secrets> |

## Commands

| Purpose | Command |
|---|---|
| Build | <...> |
| Test (everything) | <...> |
| Format or lint check | <...> |
| Front-end type check and tests | <...> |
| Run locally | <...> |

Notes on running them (for example a variable that skips tests needing the network): <...>

## Never cut

Things no plan may trade away for speed, for example: <data isolation between customers, backups that restore,
rollback, secrets kept out of Git, a security test before a paid launch>.

## Main branch

<main>
