import { gsap } from 'gsap'
import QRCode from 'qrcode'
import { makeCard } from './card.js'

const data = JSON.parse(document.querySelector('#edition').textContent)
const { members, wall, covers, base } = data
const portable = !!data.portable
const root = document.querySelector('#wrapped')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const listUrl = portable ? '#imiona' : base + '#imiona'
const cover = ([slug, title]) =>
  covers[slug]
    ? '<img class="cover" src="' + covers[slug] + '" alt="' + esc(title) + '">'
    : '<span class="cover fallback">' + esc(title) + '</span>'
const states = new Map()
let state,
  personal,
  sound = true,
  audio,
  animation,
  pending,
  sessionKey
function beep(notes = [420], length = 0.1) {
  if (!sound || document.hidden) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
    notes.forEach((n, i) => {
      const start = audio.currentTime + i * length
      const o = audio.createOscillator(),
        g = audio.createGain()
      o.frequency.value = n
      g.gain.setValueAtTime(0.065, start)
      g.gain.exponentialRampToValueAtTime(0.0001, start + length * 1.75)
      o.connect(g)
      g.connect(audio.destination)
      o.start(start)
      o.stop(start + length * 2)
    })
  } catch {
    sound = false
  }
}
function selectDeck(key) {
  if (!states.has(key)) {
    const slides = structuredClone(data.decks[key])
    for (const s of slides)
      if (s.options) {
        for (let i = s.options.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[s.options[j], s.options[i]] = [s.options[i], s.options[j]]
        }
      }
    states.set(key, { slides, index: 0, picks: new Map() })
  }
  sessionKey = key
  state = states.get(key)
  personal = key !== 'club'
  if (personal) sound = false
}
function reset() {
  clearTimeout(pending)
  animation?.revert()
  root.scrollTop = 0
}
function route() {
  if (location.hash === '#imiona') {
    reset()
    root.className = 'directory'
    root.innerHTML =
      '<section><p class="tag">BOOK CLUB / WRAPPED</p><h1>Twoja kolej.</h1><p>Wybierz swoje imię</p><div class="names">' +
      members
        .map(
          (p) =>
            '<a href="' + (portable ? '#' + p.slug : base + p.slug + '/') + '">' + esc(p.name) + '</a>',
        )
        .join('') +
      '</div><a class="pill" href="' +
      (portable ? '#club' : base) +
      '">← Wspólne Wrapped</a></section>'
    return
  }
  const id = portable ? location.hash.slice(1) : data.key
  selectDeck(Object.hasOwn(data.decks, id) ? id : data.key)
  render()
}
const now = () => state.slides[state.index]
function controls(s, picked) {
  const last = state.index === state.slides.length - 1
  return (
    '<footer><button data-back ' +
    (!state.index ? 'disabled' : '') +
    '>← Wstecz</button><a href="' +
    listUrl +
    '">' +
    (personal ? 'Zmień imię' : 'Zobacz swoje podsumowanie') +
    '</a><button data-next>' +
    (last ? 'Od początku ↺' : s.options && !picked ? 'Pomiń →' : 'Dalej →') +
    '</button></footer>'
  )
}
function options(s, pick) {
  const win = s.options.find((x) => x.win)
  const choices = s.options
    .map((o, i) => {
      const status = pick && o.win ? 'correct' : pick === o ? 'miss' : ''
      return (
        '<button class="choice ' +
        status +
        '" data-pick="' +
        i +
        '" ' +
        (pick ? 'disabled' : '') +
        '><span class="letter">' +
        (status === 'correct' ? '✓' : status === 'miss' ? '×' : 'ABCD'[i]) +
        '</span>' +
        (o.cover ? cover([o.cover, o.name]) : '') +
        '<strong>' +
        esc(o.name) +
        '</strong>' +
        (pick && o.label ? '<small>' + esc(o.label) + '</small>' : '') +
        '</button>'
      )
    })
    .join('')
  return (
    '<div class="choices ' +
    (s.options.some((x) => x.cover) ? 'illustrated' : '') +
    '">' +
    choices +
    '</div>' +
    (pick
      ? '<p class="reaction" role="status"><b>' +
        (pick.win ? 'Trafione! ' : 'Niespodzianka! ') +
        esc(win.name) +
        '</b> · ' +
        esc(s.reveal) +
        '</p>'
      : '')
  )
}
function chart(hist) {
  return (
    '<div class="chart" aria-label="Rozkład ocen">' +
    hist
      .map(
        (v, i) =>
          '<div aria-label="Ocena ' +
          (i + 1) +
          ', głosów ' +
          v +
          '"><b>' +
          v +
          '</b><i style="height:' +
          Math.max(1, (v / Math.max(...hist)) * 74) +
          '%"></i><span>' +
          (i + 1) +
          '</span></div>',
      )
      .join('') +
    '</div>'
  )
}
function render() {
  reset()
  const { index, slides, picks } = state,
    s = now(),
    pick = picks.get(index)
  const count = slides.length
  root.className =
    (personal ? 'personal ' : 'club ') +
    'theme' +
    (index % 5) +
    ' ' +
    (s.kind || '') +
    (s.options ? ' question' : '')
  const mosaic =
    s.kind === 'wall'
      ? '<div class="mosaic" aria-hidden="true">' + wall.map(cover).join('') + '</div>'
      : ''
  const media = s.cover ? '<div class="jacket">' + cover([s.cover, s.title]) + '</div>' : ''
  const heading =
    '<div class="copy"><p class="tag">' +
    esc(s.kicker) +
    '</p><h1 tabindex="-1">' +
    esc(s.title) +
    '</h1>' +
    (s.hero != null && s.hero !== ''
      ? '<div class="hero ' + (typeof s.hero === 'number' ? 'short' : '') + '">' + esc(s.hero) + '</div>'
      : '') +
    (s.hist ? chart(s.hist) : '') +
    (s.detail ? '<p class="detail">' + esc(s.detail) + '</p>' : '') +
    '</div>'
  root.innerHTML =
    '<div class="track"><div style="width:' +
    (100 * (index + 1)) / count +
    '%"></div></div><header><strong>✳ BOOK CLUB <i>WRAPPED</i></strong><span>' +
    String(index + 1).padStart(2, '0') +
    ' / ' +
    count +
    '</span><button data-audio aria-pressed="' +
    sound +
    '">Dźwięk ' +
    (sound ? 'wł.' : 'wył.') +
    '</button></header>' +
    '<section class="stage">' +
    mosaic +
    '<div class="art" aria-hidden="true"></div><div class="content">' +
    media +
    heading +
    (s.options ? options(s, pick) : '') +
    (s.note && (!s.options || pick) ? '<p class="note">' + esc(s.note) + '</p>' : '') +
    (s.kind === 'qr'
      ? '<div class="scan"><a class="pill" href="' + listUrl + '">Wybierz imię ↗</a></div>'
      : '') +
    (s.kind === 'card' ? '<div class="output">Przygotowuję kartę…</div>' : '') +
    (s.id === 'empty' ? '<a href="' + data.home + '">Wróć do archiwum</a>' : '') +
    '</div></section>' +
    controls(s, pick)
  root.querySelector('h1').focus({ preventScroll: true })
  if (s.kind === 'qr') {
    const scan = root.querySelector('.scan')
    const target = portable ? data.lan : new URL(listUrl, location.href).href
    if (target && !/^https?:\/\/(localhost|127\.)/.test(target)) {
      QRCode.toDataURL(target, { width: 480, margin: 4 })
        .then((src) => {
          const img = new Image()
          img.src = src
          img.alt = 'Kod QR do wyboru imienia'
          scan.prepend(img)
        })
        .catch(() => {})
    } else scan.insertAdjacentHTML('afterbegin', '<p>Podgląd lokalny · kod QR wymaga adresu Wi-Fi.</p>')
  }
  if (s.kind === 'card') {
    const output = root.querySelector('.output')
    makeCard(s, covers)
      .then((canvas) => {
        const image = new Image()
        image.src = canvas.toDataURL('image/png')
        image.alt = 'Podgląd karty ' + s.name
        const link = document.createElement('a')
        link.download = 'Wrapped-' + sessionKey + '.png'
        link.href = image.src
        link.textContent = 'Zapisz PNG ↓'
        link.className = 'pill'
        output.replaceChildren(image, link)
      })
      .catch(() => {
        output.textContent = 'Nie udało się utworzyć karty. '
        const retry = document.createElement('button')
        retry.textContent = 'Ponów'
        retry.onclick = render
        output.append(retry)
      })
  }
  if (!reduced.matches)
    animation = gsap.context(() => {
      const from = (sel, props) => {
        const nodes = root.querySelectorAll(sel)
        if (nodes.length) gsap.from(nodes, props)
      }
      if (pick) {
        from('.reaction,.correct', { scale: 0.86, opacity: 0, duration: 0.38, ease: 'back.out(2)' })
        const stage = root.querySelector('.stage')
        for (let i = 0; i < 26; i++) {
          const bit = document.createElement('i')
          bit.className = 'confetti'
          stage.append(bit)
          gsap.to(bit, {
            x: (Math.random() - 0.5) * innerWidth,
            y: (Math.random() - 0.5) * innerHeight,
            rotation: 480,
            opacity: 0,
            duration: 1.2,
            onComplete: () => bit.remove(),
          })
        }
      } else {
        from('.copy h1,.hero,.detail,.tag', {
          y: 24,
          opacity: 0,
          stagger: 0.07,
          duration: 0.45,
          ease: 'power3.out',
        })
        from('.choice,.jacket,.mosaic img', {
          rotation: -9,
          y: 34,
          opacity: 0,
          stagger: 0.028,
          duration: 0.44,
        })
        from('.chart i', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.04 })
        if (typeof s.hero === 'number')
          from('.hero', { innerText: 0, snap: { innerText: 1 }, duration: 0.7 })
      }
    }, root)
}
function move(delta) {
  if (!state || location.hash === '#imiona' || root.querySelector('.waiting')) return
  if (delta === 1 && state.index === state.slides.length - 1) {
    states.delete(sessionKey)
    selectDeck(sessionKey)
  } else state.index = Math.max(0, state.index + delta)
  beep([360, 535], 0.05)
  render()
}
root.addEventListener('click', (e) => {
  const btn = e.target.closest('button')
  if (!btn || btn.disabled) return
  if (btn.hasAttribute('data-audio')) {
    sound = !sound
    btn.textContent = 'Dźwięk ' + (sound ? 'wł.' : 'wył.')
    btn.setAttribute('aria-pressed', String(sound))
    beep()
    return
  }
  if (btn.hasAttribute('data-pick')) {
    const pick = now().options[Number(btn.dataset.pick)]
    root.querySelectorAll('.choice').forEach((b) => (b.disabled = true))
    btn.classList.add('waiting')
    beep([110, 145, 110, 145, 110, 145], 0.065)
    pending = setTimeout(
      () => {
        state.picks.set(state.index, pick)
        render()
        beep(pick.win ? [523, 659, 784, 1046] : [440, 330, 294], 0.12)
      },
      reduced.matches ? 0 : 520,
    )
  } else move(btn.hasAttribute('data-back') ? -1 : 1)
})
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    move(e.key === 'ArrowRight' ? 1 : -1)
  }
})
window.addEventListener('hashchange', route)
route()
