// Refreshes the dynamic sections of README.md. Node 20+, no dependencies.
import { readFile, writeFile } from 'node:fs/promises'

const USER = 'Kronhyx'
const PACKAGES = ['@merkaly/nuxt', '@merkaly/nest', '@merkaly/api']
const headers = {
  'User-Agent': 'profile-readme-updater',
  Accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
}

const ago = (date) => {
  const days = Math.floor((Date.now() - new Date(date)) / 86_400_000)
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

async function releases () {
  const rows = await Promise.all(PACKAGES.map(async (name) => {
    const res = await fetch(`https://registry.npmjs.org/${name}`)
    if (!res.ok) return null
    const pkg = await res.json()
    const version = pkg['dist-tags'].latest
    return `- [\`${name}@${version}\`](https://www.npmjs.com/package/${name}) · ${ago(pkg.time[version])}`
  }))
  return rows.filter(Boolean).join('\n')
}

async function activity () {
  const res = await fetch(`https://api.github.com/users/${USER}/events/public?per_page=100`, { headers })
  if (!res.ok) return '_No public activity right now._'
  const seen = new Set()
  const lines = []
  for (const e of await res.json()) {
    const repo = e.repo.name
    let text
    if (e.type === 'PushEvent') text = `Pushed to [${repo}](https://github.com/${repo})`
    else if (e.type === 'PullRequestEvent' && e.payload.action === 'opened') text = `Opened a PR in [${repo}](${e.payload.pull_request.html_url})`
    else if (e.type === 'ReleaseEvent') text = `Released [${e.payload.release.tag_name}](${e.payload.release.html_url}) of ${repo}`
    else if (e.type === 'CreateEvent' && e.payload.ref_type === 'repository') text = `Created [${repo}](https://github.com/${repo})`
    if (!text || seen.has(text)) continue
    seen.add(text)
    lines.push(`- ${text} · ${ago(e.created_at)}`)
    if (lines.length === 5) break
  }
  return lines.join('\n') || '_No public activity right now._'
}

const replace = (src, key, value) =>
  src.replace(new RegExp(`(<!-- ${key}:start -->)[\\s\\S]*?(<!-- ${key}:end -->)`), `$1\n${value}\n$2`)

let readme = await readFile('README.md', 'utf8')
readme = replace(readme, 'releases', await releases())
readme = replace(readme, 'activity', await activity())
readme = readme.replace(/(<!-- updated:start -->)[\s\S]*?(<!-- updated:end -->)/, `$1${new Date().toISOString().slice(0, 10)}$2`)
await writeFile('README.md', readme)
