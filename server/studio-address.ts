export function studioAddress() {
  const port = Number(process.env.EXPLAIN_PORT || 4317)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid EXPLAIN_PORT.')
  const url = 'http://127.0.0.1:' + port + '/'
  return { port, url, library: url + '#/library' }
}
