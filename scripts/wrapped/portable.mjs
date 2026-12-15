import { readFileSync, writeFileSync } from 'node:fs'
import { edition } from './edition.mjs'
const read = (file) => readFileSync('.wrapped/site' + file, 'utf8')
const data = { ...edition(true), portable: true, key: 'club', home: 'https://book-club.space/' }
const html = read('/wrapped/index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, src) => '<style>' + read(src) + '</style>')
  .replace(
    /<script type="application\/json" id="edition">[\s\S]*?<\/script>/,
    () =>
      '<script type="application/json" id="edition">' +
      JSON.stringify(data).replaceAll('<', '\\u003c') +
      '</script>',
  )
  .replace(/<script type="module" src="([^"]+)"><\/script>/g, (_, src) => {
    const js = read(src)
    if (/\bimport\s*[(\{"']/.test(js)) throw Error('Podgląd wymaga dodatkowego modułu')
    return '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script>'
  })
if (!html.includes('"portable":true') || html.includes('src="/_astro/'))
  throw Error('Nie udało się osadzić podglądu')
writeFileSync('.wrapped/Book-Club-Wrapped.html', html)
