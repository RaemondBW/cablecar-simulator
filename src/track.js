// Positions are measured from the outbound rail pair. Both branches share
// the centre of the street between the points and the rotating deck.
export const middle = -1.6
export const toe = 9
export const split = 30
export const deckDistance = 11
export function trackLayout(route, end, at) {
  const market = route.from === 'Powell & Market'
  const terminal = !route.practice && route.street !== 'California'
  function clearance(s) {
    return Math.min(market ? s : Infinity, terminal ? end - s : Infinity)
  }
  function offset(s, branch) {
    const t = Math.max(0, Math.min(1, (clearance(s) - toe) / (split - toe)))
    return middle * (1 - branch * t * t * (3 - 2 * t))
  }
  function point(s, branch) {
    const p = at(s, offset(s, branch))
    const distance = clearance(s)
    if (distance > toe && distance < split) {
      // The switch curves even though the underlying street is straight.
      const slope = (offset(s + 0.1, branch) - offset(s - 0.1, branch)) * 5
      p.a += Math.atan(slope * Math.hypot(1, p.g))
    }
    return p
  }
  return { market, terminal, clearance, offset, point }
}

// Space the opposing service along the route. The first arrival waits
// clear of the turnout until the departing player has passed it.
export function passingPosition({ line, s, direction, time }) {
  const outbound = direction === 1
  const travelled = outbound ? s : line.end - s
  const min = (outbound ? line.track.market : line.track.terminal) ? split + 5 : 5
  const max = line.end - ((outbound ? line.track.terminal : line.track.market) ? split + 5 : 5)
  const first = 65 - time * 3.6
  const nearest = travelled - 16
  const d = nearest <= min ? Math.max(min, first) : first + 240 * Math.ceil((nearest - first) / 240)
  if (d > max || d - travelled > 200) return null
  return outbound ? d : line.end - d
}
