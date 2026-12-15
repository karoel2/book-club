export const fmt = (n) => n.toLocaleString('pl-PL', { maximumFractionDigits: 2 })
const mean = (a) => a.reduce((s, n) => s + n, 0) / a.length
const same = (a, b) => Math.abs(a - b) < 1e-10
const sortName = (a, b) => a.name.localeCompare(b.name, 'pl')
function metrics(values) {
  const v = [...values].sort((a, b) => a - b),
    n = v.length
  if (!n) return { n }
  const avg = mean(v)
  return {
    n,
    avg,
    median: mean([v[Math.floor((n - 1) / 2)], v[Math.floor(n / 2)]]),
    min: v[0],
    max: v.at(-1),
    sd: Math.sqrt(mean(v.map((x) => (x - avg) ** 2))),
    hist: Array.from({ length: 10 }, (_, i) => v.filter((x) => x === i + 1).length),
  }
}
export function rank(rows, ascending = false) {
  const sorted = [...rows].sort((a, b) => (a.value - b.value) * (ascending ? 1 : -1) || sortName(a, b))
  const winners = sorted.filter((x) => same(x.value, sorted[0].value))
  return {
    sorted,
    winners,
    interactive:
      sorted.length >= 4 &&
      winners.length === 1 &&
      !(sorted[4] && same(sorted[3].value, sorted[4].value)),
  }
}
export function uniqueVote(book, score) {
  const all = Object.entries(book.scores).filter(([, v]) => v != null)
  const hit = all.filter(([, v]) => v === score)
  if (all.length < 4 || hit.length !== 1) return null
  return [
    hit[0][0],
    ...all
      .filter(([, v]) => v !== score)
      .slice(0, 3)
      .map(([k]) => k),
  ]
}
export function analyze(raw) {
  const names = new Set()
  const books = raw.map(({ title, scores, slug }) => {
    for (const [name, v] of Object.entries(scores)) {
      names.add(name)
      if (v !== null && (!Number.isFinite(v) || v < 1 || v > 10))
        throw Error('Niepoprawna ocena ' + title)
    }
    const valid = Object.fromEntries(Object.entries(scores).filter(([, v]) => v !== null))
    return { name: title, slug, scores: valid, ...metrics(Object.values(valid)) }
  })
  const eligible = books.filter((b) => b.n >= 5)
  const people = [...names]
    .map((name) => {
      const read = books.filter((b) => name in b.scores)
      const stats = metrics(read.map((b) => b.scores[name]))
      const differences = read
        .filter((b) => b.n >= 5)
        .map((b) => {
          const score = b.scores[name],
            others = mean(
              Object.entries(b.scores)
                .filter(([k]) => k !== name)
                .map(([, v]) => v),
            )
          return { name: b.name, slug: b.slug, score, others, value: score - others, n: b.n - 1 }
        })
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      return {
        name,
        ...stats,
        top: read.filter((b) => b.scores[name] === stats.max).sort(sortName),
        low: read.filter((b) => b.scores[name] === stats.min).sort(sortName),
        differences,
        divergence: differences.length >= 5 ? mean(differences.map((x) => Math.abs(x.value))) : null,
      }
    })
    .sort(sortName)
  const pairs = []
  for (const [i, p] of people.entries())
    for (const q of people.slice(i + 1)) {
      const members = [p.name, q.name]
      const common = books
        .filter((b) => members.every((k) => k in b.scores))
        .map((b) => {
          const votes = members.map((k) => b.scores[k])
          return { title: b.name, votes, gap: Math.abs(votes[0] - votes[1]) }
        })
        .sort((a, b) => b.gap - a.gap)
      if (common.length >= 8)
        pairs.push({
          name: members.join(' + '),
          members,
          common,
          n: common.length,
          value: mean(common.map((x) => x.gap)),
          matches: common.filter((x) => !x.gap).length,
        })
    }
  const voters = people.filter((p) => p.n >= 5)
  const rows = (list, key) => list.map((x) => ({ ...x, value: x[key] }))
  const defenders = voters.flatMap((p) => {
    const best = p.differences.find((x) => x.value > 0)
    return best ? [{ ...best, name: p.name, title: best.name }] : []
  })
  const compared = voters
    .filter((p) => p.divergence !== null)
    .map((p) => ({ ...p, n: p.differences.length, value: p.divergence }))
  const awards = {
    optimist: rank(rows(voters, 'avg')),
    voice: rank(compared, true),
    rebel: rank(compared),
    steady: rank(rows(voters, 'sd'), true),
    activity: rank(rows(voters, 'n')),
    best: rank(rows(eligible, 'avg')),
    critic: rank(rows(voters, 'avg'), true),
    drama: rank(rows(eligible, 'sd')),
    twins: rank(pairs, true),
    defender: rank(defenders),
    worst: rank(rows(eligible, 'avg'), true),
  }
  return {
    books,
    people,
    pairs,
    awards,
    club: metrics(books.flatMap((b) => Object.values(b.scores))),
    count: people.filter((p) => p.n).length,
  }
}
