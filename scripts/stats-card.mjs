// Generates dist/stats.svg from the GitHub GraphQL API. Node 20+, no dependencies.
import { mkdir, writeFile } from 'node:fs/promises'

const USER = process.env.GITHUB_USER || 'Kronhyx'
const ACCENT = '#ba2746'
const token = process.env.STATS_TOKEN || process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN is required')

const query = `query($login: String!) {
  user(login: $login) {
    createdAt
    contributionsCollection {
      contributionCalendar { totalContributions }
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      restrictedContributionsCount
    }
    repositoriesContributedTo(contributionTypes: [COMMIT, PULL_REQUEST], includeUserRepositories: true) { totalCount }
  }
}`

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats-card' },
  body: JSON.stringify({ query, variables: { login: USER } }),
})
const { data, errors } = await res.json()
if (errors) throw new Error(JSON.stringify(errors))

const c = data.user.contributionsCollection
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const fmt = (n) => new Intl.NumberFormat('en-US').format(n)
const years = new Date().getFullYear() - new Date(data.user.createdAt).getFullYear()

const metrics = [
  ['Contributions (last 12 months)', c.contributionCalendar.totalContributions],
  ['Commits + private work', c.totalCommitContributions + c.restrictedContributionsCount],
  ['Pull requests', c.totalPullRequestContributions],
  ['Code reviews', c.totalPullRequestReviewContributions],
  ['Repositories contributed to', data.user.repositoriesContributedTo.totalCount],
  ['Years on GitHub', years],
]

const rows = metrics.map(([label, value], i) => {
  const y = 70 + i * 22
  return `<g style="animation: fade .5s ease ${0.1 + i * 0.08}s both">
    <circle cx="28" cy="${y - 4}" r="3" fill="${ACCENT}"/>
    <text x="42" y="${y}" class="label">${esc(label)}</text>
    <text x="440" y="${y}" class="value" text-anchor="end">${fmt(value)}</text>
  </g>`
}).join('\n  ')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="467" height="195" viewBox="0 0 467 195" role="img" aria-label="GitHub activity">
  <style>
    .title { font: 600 18px 'Segoe UI', Ubuntu, sans-serif; fill: ${ACCENT}; }
    .label { font: 400 14px 'Segoe UI', Ubuntu, sans-serif; fill: #c9d1d9; }
    .value { font: 700 14px 'Segoe UI', Ubuntu, sans-serif; fill: #ffffff; }
    @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  </style>
  <rect x="0.5" y="0.5" width="466" height="194" rx="6" fill="#0d1117"/>
  <text x="25" y="36" class="title">GitHub activity</text>
  ${rows}
</svg>
`

await mkdir('dist', { recursive: true })
await writeFile('dist/stats.svg', svg)
console.log(Object.fromEntries(metrics))
