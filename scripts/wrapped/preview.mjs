import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
const lan = process.argv.includes('--lan')
const interfaces = Object.values(networkInterfaces())
  .flat()
  .filter(
    (i) =>
      !i.internal &&
      i.family === 'IPv4' &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address),
  )
const address = lan ? process.env.WRAPPED_IP || interfaces[0]?.address : '127.0.0.1'
if (!address || (lan && !interfaces.some((i) => i.address === address)))
  throw Error('Brak lokalnego adresu IPv4. Sprawdź połączenie Wi-Fi.')
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8' }
const port = 4337
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/') {
    res.writeHead(302, { Location: '/wrapped/' })
    res.end()
    return
  }
  if (!/^\/(wrapped(\/[a-z0-9-]+)?\/?|_astro\/[\w.-]+\.(js|css))$/.test(path)) {
    res.writeHead(404)
    res.end()
    return
  }
  const file = path.startsWith('/wrapped') ? path.replace(/\/$/, '') + '/index.html' : path
  try {
    const bytes = await readFile('.wrapped/site' + file)
    res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)], 'Cache-Control': 'no-store' })
    res.end(bytes)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(port, address, () =>
  console.log('Podgląd Wrapped: http://' + address + ':' + port + '/wrapped/  ·  Ctrl+C kończy próbę'),
)
