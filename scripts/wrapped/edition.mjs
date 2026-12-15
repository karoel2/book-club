import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { analyze } from './stats.mjs'
import { clubStory, personal } from './story.mjs'
const digest = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex')
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const draft = '.wrapped/draft.json',
  copy = '.wrapped/editorial.json'
const release = 'src/data/wrapped-approved.json'
const slug = (s) =>
  s
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
function generate(ref) {
  const git = (...args) => execFileSync('git', args, { maxBuffer: 12e6 })
  const source = ref
    ? git('rev-parse', '--verify', ref + '^{commit}')
        .toString()
        .trim()
    : 'working-tree'
  const get = (path) => (ref ? git('show', source + ':' + path) : readFileSync(path))
  const raw = JSON.parse(get('src/data/books.json'))
  const assets = 'src/assets/covers/'
  const files = ref
    ? git('ls-tree', '--name-only', source + ':src/assets/covers')
        .toString()
        .split('\n')
    : new Set()
  const covers = {}
  for (const b of raw) {
    b.slug = slug(b.title)
    if (!b.slug || Object.hasOwn(covers, b.slug)) throw Error('Sprawdź identyfikator: ' + b.title)
    covers[b.slug] = null
    for (const type of ['jpg', 'jpeg', 'png', 'webp', 'avif']) {
      const file = b.slug + '.' + type
      if (ref ? !files.includes(file) : !existsSync(assets + file)) continue
      covers[b.slug] =
        'data:image/' +
        (type === 'jpg' ? 'jpeg' : type) +
        ';base64,' +
        get(assets + file).toString('base64')
      break
    }
  }
  const snapshot = { source, raw, covers }
  const version = digest(snapshot)
  if (existsSync(copy) && read(copy).version !== version)
    throw Error('Zachowaj poprzedni katalog .wrapped pod inną nazwą przed zmianą danych.')
  mkdirSync('.wrapped', { recursive: true })
  write(draft, snapshot)
  if (!existsSync(copy)) write(copy, { version, notes: {} })
}
export function compile(snapshot, editorial) {
  if (editorial.version !== digest(snapshot)) throw Error('Treści pochodzą z innej wersji danych')
  const f = analyze(snapshot.raw)
  const members = f.people.map((p) => ({ name: p.name, slug: slug(p.name) }))
  if (
    new Set(members.map((x) => x.slug)).size !== members.length ||
    members.some((x) => !x.slug || x.slug === 'club')
  )
    throw Error('Konflikt identyfikatorów profili')
  const decks = { club: clubStory(f) }
  members.forEach(({ slug }, i) => (decks[slug] = personal(f, f.people[i])))
  if (editorial.order) {
    const order = editorial.order
    const ids = decks.club.map((x) => x.id)
    const before = (a, b) => !ids.includes(a) || !ids.includes(b) || order.indexOf(a) < order.indexOf(b)
    if (
      !Array.isArray(order) ||
      order.length !== ids.length ||
      !ids.every((id) => order.includes(id)) ||
      order[0] !== ids[0] ||
      order.at(-1) !== ids.at(-1) ||
      ![
        ['consensus', 'same'],
        ['defender', 'defense'],
        ['drama', 'range'],
        ['best', 'peak'],
        ['twins', 'matches'],
        ['end', 'qr'],
      ].every(([a, b]) => before(a, b))
    )
      throw Error('Niepełny scenariusz lub przedwczesne rozwiązanie')
    decks.club.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  }
  const facts = {}
  for (const [key, deck] of Object.entries(decks))
    for (const slide of deck) {
      const id = key + '/' + slide.id
      facts[id] = digest(slide)
      const note = editorial.notes[id]
      if (note) {
        if (
          note.fact !== facts[id] ||
          typeof note.text !== 'string' ||
          /\d/.test(note.text) ||
          note.text.length > 160
        )
          throw Error('Sprawdź tekst i źródło: ' + id)
        slide.note = note.text
      }
    }
  for (const id of Object.keys(editorial.notes)) if (!facts[id]) throw Error('Brak faktu: ' + id)
  return {
    facts,
    stats: f,
    data: { decks, members, covers: snapshot.covers, wall: f.books.map((b) => [b.slug, b.name]) },
  }
}
export function edition(preview) {
  if (!preview) return existsSync(release) ? read(release) : null
  return compile(read(draft), read(copy)).data
}
export function run(command, ref) {
  if (command === 'generate') generate(ref)
  const { stats, facts, data } = compile(read(draft), read(copy))
  const token = digest(data).slice(0, 12)
  write('.wrapped/scenes.json', data.decks)
  write('.wrapped/facts.json', { source: read(draft).source, facts, stats })
  console.log(
    read(draft).source,
    stats.books.length,
    'książek',
    stats.club.n,
    'ocen',
    stats.count,
    'osób',
    data.decks.club.length,
    'ekranów. Wersja',
    token,
  )
  if (command === 'approve') {
    if (ref !== token) throw Error('Podaj identyfikator sprawdzonej wersji')
    write(release, data)
  }
}
