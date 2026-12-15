import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { edition } from './edition.mjs'

const data = JSON.parse(JSON.stringify(edition(true)))
const parse = (html) =>
  JSON.parse(html.match(/<script type="application\/json" id="edition">([\s\S]*?)<\/script>/)[1])
for (const [id, slides] of Object.entries(data.decks)) {
  const path = '.wrapped/site/wrapped/' + (id === 'club' ? '' : id + '/') + 'index.html'
  const html = readFileSync(path, 'utf8')
  const page = parse(html)
  assert.equal(page.key, id)
  assert.deepEqual(page.decks[id], slides)
  for (const s of slides) {
    if (s.options) {
      assert.equal(new Set(s.options.map((x) => x.name)).size, 4)
      assert.equal(s.options.filter((x) => x.win).length, 1)
    }
  }
  if (id !== 'club' && slides[0].id !== 'empty') {
    assert.equal(slides.at(-1).kind, 'card')
    assert.equal(slides.filter((x) => x.id === 'role').length, 1)
  }
}
const standalone = readFileSync('.wrapped/Book-Club-Wrapped.html', 'utf8')
assert.deepEqual(parse(standalone).decks, data.decks)
assert.doesNotMatch(standalone, /<script[^>]+src=|<link[^>]+stylesheet/)
if (!existsSync('src/data/wrapped-approved.json')) assert.ok(!existsSync('dist/wrapped/index.html'))
console.log('Zweryfikowano trasy i wersję offline:', Object.keys(data.decks).length)
