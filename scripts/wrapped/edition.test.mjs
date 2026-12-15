import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { compile } from './edition.mjs'
import { analyze } from './stats.mjs'
import { personal, clubStory } from './story.mjs'
const digest = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const raw = Array.from({ length: 9 }, (_, i) => ({
  slug: 'b' + i,
  title: 'Żółć ' + i,
  scores: { A: 8, B: 7, C: 8, D: 5, E: 6, F: null },
}))
const snapshot = { raw, covers: {}, source: 'fixture' }
const edit = { version: digest(snapshot), notes: {} }
test('powtarzalność, komplet odpowiedzi i profile bez ocen', () => {
  const { data } = compile(snapshot, edit)
  assert.deepEqual(data, compile(snapshot, edit).data)
  assert.equal(data.decks.f[0].id, 'empty')
  assert.equal(data.decks.a.at(-1).extra, 6)
  assert.equal(data.decks.a.at(-1).top.length, 3)
  for (const s of Object.values(data.decks)
    .flat()
    .filter((x) => x.options)) {
    assert.equal(new Set(s.options.map((o) => o.name)).size, 4)
    assert.equal(s.options.filter((o) => o.win).length, 1)
  }
})
test('zmiana danych lub niepasujący tekst unieważnia szkic', () => {
  const { facts } = compile(snapshot, edit)
  const notes = { 'club/intro': { fact: facts['club/intro'], text: 'Pierwszy tekst' } }
  assert.equal(compile(snapshot, { ...edit, notes }).data.decks.club[0].note, 'Pierwszy tekst')
  assert.throws(() => compile({ ...snapshot, raw: [] }, { ...edit, notes }))
  notes['club/intro'].text = 'Podano 77 ocen'
  assert.throws(() => compile(snapshot, { ...edit, notes }))
  assert.throws(() => compile(snapshot, { ...edit, order: ['intro'] }))
})
test('pusta edycja i brak par nie blokują wyjścia', () => {
  assert.equal(clubStory(analyze([])).at(-1).id, 'empty')
  const f = analyze(raw.slice(0, 5))
  assert.ok(!personal(f, f.people[0]).some((s) => s.id === 'near'))
  assert.equal(clubStory(f).at(-1).id, 'qr')
})
test('ranking pomija drugi tytuł tego samego obrońcy', () => {
  const f = analyze(raw)
  const names = f.awards.defender.sorted.map((x) => x.name)
  assert.equal(new Set(names).size, names.length)
  assert.equal(f.awards.defender.interactive, false)
})

test('po odsłonięciu wyniku podajemy tytuł i średnią drugiej książki', () => {
  const books = [9, 8, 7, 6, 5].map((score, i) => ({
    title: 'Tytuł ' + i,
    slug: 'b' + i,
    scores: { A: score, B: score, C: score, D: score, E: score },
  }))
  const slide = clubStory(analyze(books)).find((s) => s.id === 'best')
  assert.match(slide.reveal, /„Tytuł 1”/)
  assert.match(slide.reveal, /9,00 do 8,00/)
  assert.equal(slide.options.length, 4)
})
