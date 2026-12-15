export async function makeCard(slide, covers) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const c = canvas.getContext('2d')
  const lime = '#daff30',
    pink = '#ff80c8',
    blue = '#2530dc'
  c.fillStyle = blue
  c.fillRect(0, 0, 1080, 1920)
  function star(x, y, r, color) {
    c.save()
    c.translate(x, y)
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18
      const d = i % 2 ? r * 0.62 : r
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    c.closePath()
    c.fill()
    c.restore()
  }
  star(950, 100, 310, pink)
  star(28, 1880, 265, lime)
  function line(text, x, y, size, color = '#fff', width = 924, align = 'left') {
    c.fillStyle = color
    c.textAlign = align
    c.font = '900 ' + size + 'px Arial, sans-serif'
    c.fillText(text, x, y, width)
  }
  line('BOOK CLUB   /   WRAPPED', 78, 128, 45)
  line(slide.name, 70, 410, 190, lime)
  line(slide.role, 78, 515, 65)
  line(String(slide.n), 75, 850, 205)
  line(slide.avg, 545, 850, 205, lime, 470)
  line('LICZBA OCEN', 80, 934, 39)
  line('ŚREDNIA', 555, 934, 39)
  line('NA TWOJEJ PÓŁCE', 80, 1140, 46)
  const count = slide.top.length
  await Promise.all(
    slide.top.map(async ([slug, title], i) => {
      const x = 540 - 158 * count + 316 * i + 12,
        y = 1200
      c.fillStyle = pink
      c.fillRect(x + 10, y + 10, 292, 444)
      if (covers[slug]) {
        const img = new Image()
        img.src = covers[slug]
        try {
          await img.decode()
          c.drawImage(img, x, y, 292, 444)
          return
        } catch {}
      }
      c.fillStyle = lime
      c.fillRect(x, y, 292, 444)
      let lines = [],
        size = 40
      do {
        c.font = '900 ' + size + 'px Arial'
        lines = ['']
        for (const word of title.split(' ')) {
          const t = (lines.at(-1) + ' ' + word).trim()
          if (lines.at(-1) && c.measureText(t).width > 260) lines.push(word)
          else lines[lines.length - 1] = t
        }
        if (lines.length * size * 1.25 < 410) break
        size -= 2
      } while (size > 10)
      lines.forEach((s, j) =>
        line(
          s,
          x + 146,
          y + 230 + (j - (lines.length - 1) / 2) * size * 1.25,
          size,
          blue,
          260,
          'center',
        ),
      )
    }),
  )
  if (slide.extra) line('+' + slide.extra + ' na najwyższej półce', 540, 1740, 46, lime, 740, 'center')
  line('book-club.space', 1000, 1830, 50, 'white', 700, 'right')
  return canvas
}
