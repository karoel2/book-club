import { fmt, rank, uniqueVote } from './stats.mjs'
export const labels = {
  optimist: 'Wieczny Optymista',
  steady: 'Żelazna Konsekwencja',
  voice: 'Głos Klubu',
  rebel: 'Pod Prąd',
  activity: 'Złoty Mól',
  critic: 'Literacki Kat',
  best: 'Królowa Klubu',
  drama: 'Generator Dram',
  twins: 'Bratnie Dusze',
  defender: 'Adwokat Diabła',
  worst: 'Literacka Katastrofa',
}
const poses = {
  optimist: 'Kto ma najwyższą średnią wystawionych ocen?',
  steady: 'Czyje oceny najmniej różnią się od własnej średniej?',
  voice: 'Czyje oceny są średnio najbliżej opinii reszty?',
  rebel: 'Czyje oceny najbardziej odbiegają od średniej pozostałych?',
  activity: 'Kto wystawił najwięcej ocen?',
  critic: 'Kto ma najniższą średnią wystawionych ocen?',
  best: 'Która książka ma najwyższą średnią?',
  drama: 'Która książka najbardziej podzieliła klub?',
  twins: 'Która para ocenia najbardziej podobnie?',
  defender: 'Kto najbardziej przebił średnią pozostałych?',
  worst: 'Która książka zebrała najniższą średnią?',
}
const equal = (a, b) => Math.abs(a - b) < 1e-10
const join = (xs) => xs.map((x) => x.name).join(' · ')
const bookTitle = (name) => '„' + name.replace(/^"|"$/g, '') + '”'
const decimal = (n) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const namesAt = (b, value) =>
  Object.keys(b.scores)
    .filter((name) => b.scores[name] === value)
    .join(', ')
const desc = (b) =>
  Object.entries(b.scores)
    .sort((a, b) => a[1] - b[1])
    .map(([k, v]) => k + ' ' + fmt(v))
    .join('  ·  ')
const option = (name, label = '', cover = null) => ({ name, label, cover })
function quiz(id, title, options, reveal, kicker = 'Zgadnij') {
  if (options.length !== 4 || new Set(options.map((x) => x.name)).size !== 4) return null
  return { id, title, kicker, options: options.map((x, i) => ({ ...x, win: i === 0 })), reveal }
}
function numberQuiz(id, title, value, nums, unit) {
  return quiz(
    id,
    title,
    [...new Set([value, ...nums].map(fmt))].slice(0, 4).map((n) => option(n)),
    unit,
  )
}
function award(id, r) {
  const w = r.winners[0]
  if (!w) return null
  if (!r.interactive)
    return {
      id,
      kicker: 'Z archiwum',
      title: poses[id],
      hero: join(r.winners),
      detail: fmt(w.value) + ' · ' + labels[id],
    }
  const second = r.sorted[1]
  const runners = r.sorted.filter((x) => equal(x.value, second.value))
  const otherNames = runners.map((x) => (id === 'best' ? bookTitle(x.name) : x.name)).join(' i ')
  const comparison = ['voice', 'rebel'].includes(id)
  const precise = r.sorted
    .slice(0, 4)
    .some((o, i, rows) =>
      rows.some((x) => !equal(o.value, x.value) && decimal(o.value) === decimal(x.value)),
    )
  const opts = r.sorted.slice(0, 4).map((x) => {
    const n = x.n
    const few = [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
    const unit = comparison
      ? few
        ? 'porównania'
        : 'porównań'
      : id === 'twins'
        ? few
          ? 'książki'
          : 'książek'
        : id === 'defender'
          ? few
            ? 'inne oceny'
            : 'innych ocen'
          : few
            ? 'oceny'
            : 'ocen'
    let label =
      (precise
        ? x.value.toLocaleString('pl-PL', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
        : decimal(x.value)) +
      ' · ' +
      n +
      ' ' +
      unit
    if (id === 'activity') label = n + ' ' + unit
    if (id === 'defender') label = '+' + label
    return option(x.name + (x.title ? ' · ' + bookTitle(x.title) : ''), label, x.slug)
  })
  const extreme = w.differences?.[0]
  const gap = w.common?.[0]
  const detail = {
    activity: () =>
      'Drugie miejsce: ' + otherNames + ' (' + second.n + '). Różnica: ' + (w.n - second.n) + '.',
    critic: () =>
      'Najwyższa nota to ' +
      fmt(w.max) +
      '/10 za książkę ' +
      w.top.map((t) => bookTitle(t.name)).join(' i ') +
      '.',
    optimist: () =>
      'Najniższa nota to ' +
      fmt(w.min) +
      '/10 za książkę ' +
      w.low.map((t) => bookTitle(t.name)).join(' i ') +
      '.',
    steady: () =>
      'Wszystkie oceny mieszczą się między ' +
      fmt(w.min) +
      ' a ' +
      fmt(w.max) +
      '. Odchylenie standardowe wynosi ' +
      decimal(w.sd) +
      ' pkt.',
    voice: () =>
      'Średnia różnica względem reszty to ' +
      decimal(w.value) +
      ' pkt. Drugie miejsce: ' +
      otherNames +
      ' (' +
      decimal(second.value) +
      ' pkt).',
    rebel: () =>
      'Średnia różnica to ' +
      decimal(w.value) +
      ' pkt. Największa różnica: ' +
      bookTitle(extreme.name) +
      ' — ' +
      w.name +
      ' ' +
      fmt(extreme.score) +
      ', reszta ' +
      decimal(extreme.others) +
      '.',
    best: () =>
      decimal(w.value) +
      ' do ' +
      decimal(second.value) +
      '. Na drugim miejscu ' +
      otherNames +
      ', tylko ' +
      fmt(w.value - second.value) +
      ' pkt za liderem.',
    drama: () =>
      'Największe odchylenie ocen: ' +
      decimal(w.sd) +
      ' pkt. ' +
      namesAt(w, w.min) +
      ' — ' +
      fmt(w.min) +
      '/10, ' +
      namesAt(w, w.max) +
      ' — ' +
      fmt(w.max) +
      '/10.',
    twins: () =>
      'Średnia różnica: ' +
      decimal(w.value) +
      ' pkt. Największa różnica przy książce ' +
      bookTitle(gap.title) +
      ' — ' +
      w.members.map((n, i) => n + ' ' + gap.votes[i]).join(', ') +
      '.',
    defender: () =>
      'Ocena ' +
      fmt(w.score) +
      '/10 przy średniej pozostałych ' +
      fmt(w.others) +
      '/10. Różnica: +' +
      fmt(w.value) +
      ' pkt.',
    worst: () =>
      'Średnia ' +
      decimal(w.avg) +
      '/10. Najwyższa nota: ' +
      namesAt(w, w.max) +
      ' — ' +
      fmt(w.max) +
      '/10.',
  }[id]()
  return quiz(id, poses[id], opts, detail, labels[id])
}
export function clubStory(f) {
  const { books, club, count, awards: a } = f
  const out = [],
    add = (id, kicker, title, hero, detail, extra = {}) =>
      out.push({ id, kicker, title, hero, detail, ...extra })
  add(
    'intro',
    'Book Club Wrapped',
    'Mieliśmy tylko poczytać kilka książek…',
    '',
    'Historia naszego klubu',
    { kind: 'wall' },
  )
  add('books', 'Na półce', 'Tyle książek trafiło do archiwum.', books.length)
  add('votes', 'Na skali od 1 do 10', 'Tyle razy padła ocena.', club.n)
  add('people', 'Przy wspólnym stole', 'Tyle osób wystawiło oceny.', count)
  if (!club.n) return [...out, { id: 'empty', title: 'Jeszcze nie mamy ocen.' }]
  const rated = books.filter((b) => b.n >= 5)
  const popular = rank(rated.map((b) => ({ ...b, value: b.n })))
  if (popular.winners.length === 1 && popular.sorted.length >= 4)
    out.push(
      quiz(
        'popular',
        'Która książka zebrała najwięcej ocen?',
        popular.sorted.slice(0, 4).map((b) => option(b.name, b.n + ' ocen', b.slug)),
        'Liczba ocen: ' +
          popular.sorted[0].n +
          '. Drugie miejsce: ' +
          popular.sorted
            .filter((x) => x.n === popular.sorted[1].n)
            .map((x) => bookTitle(x.name))
            .join(' i ') +
          ' (' +
          popular.sorted[1].n +
          ').',
      ),
    )
  out.push(award('activity', a.activity))
  add(
    'mean',
    'Wspólny mianownik',
    'Średnia wszystkich ocen',
    fmt(club.avg),
    'Średnia z ' + club.n + ' ocen. Każdy głos ma tę samą wagę.',
  )
  add('hist', 'Pełna skala', 'Jak głosowaliśmy?', null, 'Mediana ocen: ' + fmt(club.median), {
    hist: club.hist,
  })
  out.push(award('critic', a.critic), award('optimist', a.optimist))
  const unanimous = rated.filter((b) => b.min === b.max).sort((a, b) => b.n - a.n)
  if (unanimous.length === 1) {
    const b = unanimous[0]
    out.push(
      quiz(
        'consensus',
        'Przy której książce wszyscy dali tę samą ocenę?',
        [b, ...rated.filter((x) => x.sd > 0).slice(-3)].map((x) =>
          option(x.name, fmt(x.min) + ' – ' + fmt(x.max), x.slug),
        ),
        'Wszystkie oceny (' + b.n + ') to ' + fmt(b.avg) + '/10.',
      ),
    )
    add('same', 'Pełna zgoda', b.name, b.n + ' × ' + fmt(b.avg), desc(b), { cover: b.slug })
  }
  out.push(award('steady', a.steady), award('drama', a.drama))
  const drama = a.drama.winners[0]
  if (drama && a.drama.winners.length === 1)
    add(
      'range',
      'Czy czytaliśmy tę samą książkę?',
      drama.name,
      fmt(drama.min) + ' ↔ ' + fmt(drama.max),
      desc(drama),
      { cover: drama.slug },
    )
  if (club.hist[9])
    add(
      'tens',
      'Bez zastrzeżeń',
      'Ile razy padło 10/10?',
      club.hist[9],
      'Autorzy dziesiątek: ' +
        f.people
          .filter((p) => p.hist?.[9])
          .map((p) => p.name + ' (' + p.hist[9] + ')')
          .join(', ') +
        '.',
    )
  const special = rated.find(
    (b) => uniqueVote(b, 10) && b.slug !== drama?.slug && b.slug !== a.best.winners[0]?.slug,
  )
  if (special)
    out.push(
      quiz(
        'who',
        'Kto dał 10/10 książce „' + special.name + '”?',
        uniqueVote(special, 10).map((k) => option(k, fmt(special.scores[k]) + '/10')),
        desc(special),
      ),
    )
  out.push(award('worst', a.worst), award('defender', a.defender))
  const def = a.defender.winners[0]
  if (def && a.defender.winners.length === 1)
    add(
      'defense',
      'Jednoosobowy fanklub',
      def.title,
      '+' + fmt(def.value),
      desc(books.find((b) => b.slug === def.slug)),
      { cover: def.slug },
    )
  out.push(award('rebel', a.rebel))
  if (f.pairs.length) {
    add('duos', 'W duecie', 'Tyle par oceniło wspólnie przynajmniej osiem książek.', f.pairs.length)
    out.push(award('twins', a.twins))
    const pair = a.twins.winners[0]
    if (a.twins.winners.length === 1)
      add(
        'matches',
        'Książki możecie kupować na spółkę',
        pair.name,
        pair.matches + ' / ' + pair.n,
        'Identyczne oceny · ' +
          pair.common
            .filter((c) => !c.gap)
            .map((c) => c.title)
            .join(' · '),
      )
  }
  out.push(
    numberQuiz(
      'perfectBooks',
      'Ile książek dostało choć jedną dziesiątkę?',
      books.filter((b) => b.max === 10).length,
      [2, 4, 6, 8],
      books
        .filter((b) => b.max === 10)
        .map((b) => bookTitle(b.name) + ' — ' + namesAt(b, 10))
        .join(' · ') || 'Nie padła żadna dziesiątka.',
    ),
  )
  out.push(award('voice', a.voice), award('best', a.best))
  const best = a.best.winners[0]
  if (best && a.best.winners.length === 1)
    add('peak', 'Na szczycie półki', best.name, fmt(best.avg), desc(best), { cover: best.slug })
  add(
    'end',
    'Ostatnia strona',
    'Tyle różnych gustów. Jeden klub.',
    null,
    'Dzięki za każdą dyskusję. Nawet tę o zakończeniu.',
    { kind: 'wall' },
  )
  out.push({
    id: 'qr',
    kind: 'qr',
    kicker: 'Teraz Twoja kolej',
    title: 'Odkryj swoje Wrapped',
    detail: 'Zeskanuj kod telefonem lub wybierz imię.',
  })
  return out.filter(Boolean)
}
export function personal(f, p) {
  const out = [],
    add = (id, kicker, title, hero, detail, extra = {}) =>
      out.push({ id, kicker, title, hero, detail, ...extra })
  if (!p.n) return [{ id: 'empty', title: 'Brak ocen liczbowych', detail: p.name }]
  add('hello', 'Twoje Wrapped', p.name + ', to Twoja półka.', p.n, 'Liczba Twoich ocen')
  out.push(
    numberQuiz(
      'guessAvg',
      'Jaką masz średnią ocen?',
      p.avg,
      [5.64, 6.18, 6.73, 7.09, 8.2],
      'Twoja średnia ze wszystkich ocen. Liczba ocen: ' + p.n + '.',
    ),
  )
  add('avg', 'Twoja skala', 'Średnia ocen', fmt(p.avg), 'Mediana: ' + fmt(p.median), { hist: p.hist })
  const lower = f.books.filter((b) => b.scores[p.name] < p.max)
  if (p.top.length === 1 && lower.length >= 3)
    out.push(
      quiz(
        'favorite',
        'Który tytuł ma Twoją najwyższą ocenę?',
        [p.top[0], ...lower.slice(0, 3)].map((b) =>
          option(b.name, fmt(b.scores[p.name]) + '/10', b.slug),
        ),
        'Twoja ocena: ' +
          fmt(p.max) +
          '/10. Średnia tej książki w klubie: ' +
          fmt(p.top[0].avg) +
          '/10.',
      ),
    )
  add('top', 'Ulubione', 'Twoje najlepsze tytuły', fmt(p.max) + '/10', join(p.top), {
    cover: p.top[0].slug,
  })
  if (p.min !== p.max)
    add('low', 'Drugi koniec skali', 'Najniższa ocena', fmt(p.min) + '/10', join(p.low), {
      cover: p.low[0].slug,
    })
  const diff = p.differences
  for (const x of diff.filter((d) => equal(Math.abs(d.value), Math.abs(diff[0].value))))
    add(
      'gap-' + x.slug,
      'Największa różnica',
      x.name,
      (x.value > 0 ? '+' : '') + fmt(x.value),
      'Ty: ' + fmt(x.score) + ' · Reszta: ' + fmt(x.others) + ' (' + x.n + ' głosów)',
    )
  const pairs = f.pairs
    .filter((x) => x.members.includes(p.name))
    .map((x) => ({ ...x, name: x.members.find((n) => n !== p.name) }))
  const close = rank(pairs, true)
  if (close.winners.length === 1 && pairs.length >= 4)
    out.push(
      quiz(
        'soul',
        'Kto ma najbardziej zbliżony gust do Twojego?',
        close.sorted.slice(0, 4).map((x) => option(x.name, fmt(x.value) + ' pkt')),
        'Średnia różnica: ' +
          fmt(close.winners[0].value) +
          ' pkt. Wspólne tytuły: ' +
          close.winners[0].n +
          '.',
      ),
    )
  for (const [id, title, list] of [
    ['near', 'Bratnie dusze', close.winners],
    ['far', 'Inne spojrzenie', rank(pairs).winners],
  ]) {
    if (list.length && (id === 'near' || list.length !== pairs.length))
      add(
        id,
        title,
        join(list),
        fmt(list[0].value) + ' pkt',
        'Średnia różnica ocen. ' +
          list
            .map((x) => {
              const c = x.common[0]
              return (
                x.name +
                ' · wspólne tytuły: ' +
                x.n +
                '. Największa różnica przy książce ' +
                bookTitle(c.title) +
                ' — ' +
                p.name +
                ' ' +
                c.votes[x.members.indexOf(p.name)] +
                ', ' +
                x.name +
                ' ' +
                c.votes[x.members.indexOf(x.name)] +
                '.'
              )
            })
            .join(' '),
      )
  }
  const nods = Object.entries(f.awards).flatMap(([id, r]) =>
    r.interactive
      ? r.sorted
          .slice(0, 4)
          .flatMap((x, i) =>
            x.name === p.name || x.members?.includes(p.name)
              ? [
                  (i ? 'Nominacja' : 'Wygrana') +
                    ' · ' +
                    labels[id] +
                    (x.members ? ' (' + x.members.find((n) => n !== p.name) + ')' : ''),
                ]
              : [],
          )
      : [],
  )
  if (nods.length) add('awards', 'Klubowe wyróżnienia', 'Twoja gala', null, nods.join('  /  '))
  const [role, why] =
    p.n < 5
      ? ['Początek przygody', 'Twoja półka właśnie nabiera kształtu.']
      : p.sd >= 1.8
        ? ['Poszukiwacz emocji', 'Od ' + p.min + ' do ' + p.max + ' punktów. Lubisz korzystać ze skali.']
        : p.avg >= 7.5
          ? ['Łowca zachwytów', 'Twoja średnia to aż ' + fmt(p.avg) + '.']
          : p.sd < 1
            ? ['Mistrz konsekwencji', 'Odchylenie Twoich ocen to tylko ' + fmt(p.sd) + '.']
            : p.avg < 6.4
              ? ['Literacki detektyw', 'Średnia ' + fmt(p.avg) + '. Na wysoką notę trzeba zasłużyć.']
              : [
                  'Niezależny odkrywca',
                  'Na Twojej półce mieszczą się oceny od ' + p.min + ' do ' + p.max + '.',
                ]
  add('role', 'Twój archetyp', role, null, why)
  out.push({
    id: 'card',
    kind: 'card',
    title: 'Twoja karta',
    name: p.name,
    avg: fmt(p.avg),
    n: p.n,
    role,
    top: p.top.slice(0, 3).map((b) => [b.slug, b.name]),
    extra: Math.max(p.top.length - 3, 0),
  })
  return out.filter(Boolean)
}
