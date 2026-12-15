import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, rank, uniqueVote } from './stats.mjs'
const sample = (n) =>
  Array.from({ length: n }, (_, i) => ({
    title: String(i),
    scores: { A: 8, B: 3, C: 3, D: 5, E: 5, F: null },
  }))
test('null, puste archiwum i średnia pozostałych', () => {
  assert.equal(analyze([]).club.n, 0)
  const a = analyze(sample(5))
  assert.equal(a.club.n, 25)
  assert.equal(a.count, 5)
  assert.equal(a.awards.defender.winners[0].value, 4)
  assert.equal(a.people.at(-1).n, 0)
  assert.equal(analyze([{ title: 'x', scores: { A: 2, B: 8 } }]).club.sd, 3)
})
test('próg par, brak jednej oceny', () => {
  const b = sample(8)
  assert.equal(analyze(b).pairs.length, 10)
  b[7].scores.A = null
  assert.ok(!analyze(b).pairs.some((p) => p.members.includes('A')))
  assert.equal(analyze(sample(7)).pairs.length, 0)
})
test('remis i różnice przed zaokrągleniem', () => {
  const r = (values) =>
    rank(
      values.map((value, i) => ({ name: String(i), value })),
      true,
    )
  assert.equal(r([1, 1, 2, 3]).winners.length, 2)
  assert.equal(r([1, 2, 3, 4, 4]).interactive, false)
  assert.equal(r([0.551, 0.554, 1, 2]).interactive, true)
})
test('jedna odpowiedź spośród oceniających', () => {
  const [b] = sample(1)
  assert.equal(uniqueVote(b, 3), null)
  assert.deepEqual(uniqueVote(b, 8), ['A', 'B', 'C', 'D'])
})

test('nagrody osobiste rozróżniają średnią, zmienność i zgodność z pozostałymi', () => {
  const raw = sample(6)
  raw.forEach((b, i) => {
    b.scores = {
      A: 7,
      B: i % 2 ? 10 : 9,
      C: i % 2 ? 2 : 3,
      D: i % 2 ? 6 : 8,
      E: i === 5 ? 9 : 6,
      F: i < 4 ? 10 : null,
    }
  })
  const { awards, people } = analyze(raw)
  assert.equal(awards.optimist.winners[0].name, 'B')
  assert.equal(awards.steady.winners[0].name, 'A')
  assert.equal(awards.rebel.winners[0].name, 'C')
  assert.equal(
    awards.voice.winners[0].value,
    Math.min(...people.filter((p) => p.divergence !== null).map((p) => p.divergence)),
  )
  for (const id of ['optimist', 'steady', 'voice', 'rebel'])
    assert.ok(awards[id].sorted.every((p) => p.name !== 'F'))
})
