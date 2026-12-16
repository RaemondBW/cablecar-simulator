import { trackLayout } from './track.js'
// Cross streets in outbound order. Each grade is the approximate steep portion
// AFTER that intersection, in percent. Unserved intersections still level out.
// Rounded to fit level crossings and transitions, using USGS elevation
// samples at SFMTA stops as anchors. These are not track survey grades.
const powell = [
  ['Market', 2.4],
  ['Ellis', 5.5, false],
  ['O’Farrell', 5.3],
  ['Geary', 6.1],
  ['Post', 7.5],
  ['Sutter', 15],
  ['Bush', 18.8],
  ['Pine', 12.4],
  ['California', -15],
  ['Sacramento', -10.9],
  ['Clay', -10],
  ['Washington', -12.9, false],
  ['Jackson', 8, true, -90],
]
const hyde = [
  ['Mason', 18.5],
  ['Taylor', 14.6],
  ['Jones', -5.2],
  ['Leavenworth', -11],
  ['Hyde', -12.6, true, 90],
  ['Pacific Ave', -17.8],
  ['Broadway', 14.5],
  ['Vallejo', 5],
  ['Green', 9.4],
  ['Union', 11.8],
  ['Filbert', 3],
  ['Greenwich', -6.4],
  ['Lombard', -19.5],
  ['Chestnut', -21],
  ['Francisco', -21, false],
  ['Bay', -14.6],
  ['North Point', -13.4],
  ['Beach', 0],
]
const mason = [
  ['Mason', -6, true, 90],
  ['Pacific Ave', -12],
  ['Broadway', -9],
  ['Vallejo', -8],
  ['Green', -3],
  ['Union', -3],
  ['Filbert', -5],
  ['Greenwich', -6, true, -32],
  ['Lombard', -4],
  ['Chestnut', -2],
  ['Taylor', -1, false, 32],
  ['Francisco', -1],
  ['Bay', 0],
]
const cal = [
  ['Drumm', 1],
  ['Davis', 1],
  ['Front', 1],
  ['Battery', 2],
  ['Sansome', 3],
  ['Montgomery', 6],
  ['Kearny', 12],
  ['Grant Ave', 15],
  ['Stockton', 18],
  ['Powell', 8],
  ['Mason', -2],
  ['Taylor', -5],
  ['Jones', -9],
  ['Leavenworth', -10],
  ['Hyde', -11],
  ['Larkin', -7],
  ['Polk', -4],
  ['Van Ness Ave', 0],
]
const powellHyde = {
  name: 'Powell–Hyde',
  destination: 'Fisherman’s Wharf',
  from: 'Powell & Market',
  to: 'Hyde & Beach',
  run: 'Full line',
  rows: [...powell, ...hyde],
  street: 'Powell',
}
export const routes = [
  {
    name: 'Powell–Hyde',
    destination: 'Fisherman’s Wharf',
    from: 'Hyde & Lombard',
    to: 'Hyde & Beach',
    run: 'Hyde Street descent',
    rows: hyde.slice(-6),
    street: 'Hyde',
    short: true,
    returnRoute: powellHyde,
  },
  powellHyde,
  {
    name: 'Powell–Mason',
    destination: 'Fisherman’s Wharf',
    from: 'Powell & Market',
    to: 'Taylor & Bay',
    run: 'Full line',
    rows: [...powell, ...mason],
    street: 'Powell',
  },
  {
    name: 'California Street',
    destination: 'Van Ness Avenue',
    from: 'California & Drumm',
    to: 'California & Van Ness',
    run: 'Full line',
    rows: cal,
    street: 'California',
  },
  {
    name: 'Powell–Hyde',
    destination: 'Jackson & Mason',
    from: 'Powell & Pine',
    to: 'Jackson & Mason',
    run: 'Cable crossing',
    rows: [...powell.slice(-6), ['Mason', 0]],
    street: 'Powell',
    practice: true,
  },
]
// Approximate distance along the outbound alignment, in metres. Derived
// from the public SFMTA Powell–Hyde stop locations. Divide long gaps at
// unserved intersections. The short run shares the same final five blocks.
const spacing = new Map(
  [...powell, ...hyde].map(([cross], i) => [
    cross,
    [
      68, 102, 106, 104, 105, 115, 105, 135, 65, 99, 88, 87, 171, 133, 146, 136, 145, 86, 106, 123, 97,
      104, 105, 92, 104, 104, 110, 110, 94, 89, 0,
    ][i],
  ]),
)
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export function buildLine(route) {
  let d = 0,
    street = route.street
  const blocks = route.rows.map(([cross, g, stop = true, turn = 0], i) => {
    const length =
      street === 'Jackson' || street === 'California' ? 143 : street === 'Columbus' ? 108 : 92
    const b = {
      d,
      cross,
      street,
      grade: g / 100,
      turn: (turn * Math.PI) / 180,
      stop,
      landmark: street === 'Powell' && cross === 'Geary' ? 'Union Square' : undefined,
      name: cross + (cross.endsWith('Ave') ? '' : ' St'),
    }
    if (turn) street = cross === 'Greenwich' ? 'Columbus' : cross
    d +=
      route.name === 'Powell–Hyde'
        ? spacing.get(cross)
        : turn
          ? street === 'Jackson'
            ? 143
            : 92
          : length
    return b
  })
  // The Hyde tracks leave the street grid at Beach. The passenger stop
  // is inside Victorian Park, short of the rotating deck. Keep the road
  // junction separate so the street traffic turns away at the curb.
  const last = blocks.at(-1)
  const roadEnd = last.d
  if (last.street === 'Hyde' && last.cross === 'Beach') {
    blocks.splice(-1, 0, {
      ...last,
      cross: 'Victorian Park',
      stop: false,
      turn: (-46 * Math.PI) / 180,
      parkEntrance: true,
    })
    last.d += 57
  }
  const stops = blocks.filter((b) => b.stop),
    end = stops.at(-1).d
  // Integrate tangent and vertical profile at one metre intervals.
  const points = []
  let x = 0,
    y = 0,
    z = 0,
    a = 0,
    j = 0
  for (let s = 0; s <= end + 250; s++) {
    while (blocks[j + 1]?.d <= s) j++
    const b = blocks[j],
      n = blocks[j + 1]
    const near = Math.min(s - b.d, n ? n.d - s : Infinity)
    const flat = (b.turn && s - b.d < 28) || (n?.turn && n.d - s < 28) ? 16 : 8
    const u = clamp((near - flat) / 11)
    const g = b.grade * u * u * (3 - 2 * u)
    // Ease curvature at both ends so the cab swings progressively into the street.
    const bend = s - b.d < 16 ? b : n && n.d - s <= 16 ? n : null
    if (bend?.turn) {
      const t = (s - bend.d + 16) / 32
      a += (bend.turn * Math.min(1, t * 8, (1 - t) * 8)) / 28
    }
    points.push({ x, y, z, a, g })
    const h = 1 / Math.hypot(g, 1)
    x += Math.sin(a) * h
    z -= Math.cos(a) * h
    y += g * h
  }
  function at(s, offset = 0) {
    s = clamp(s, 0, points.length - 2)
    const p = points[Math.floor(s)],
      q = points[Math.floor(s) + 1],
      f = s % 1
    const a = p.a + (q.a - p.a) * f
    return {
      x: p.x + (q.x - p.x) * f + Math.cos(a) * offset,
      y: p.y + (q.y - p.y) * f,
      z: p.z + (q.z - p.z) * f + Math.sin(a) * offset,
      a,
      g: p.g + (q.g - p.g) * f,
    }
  }
  const drop = route.street === 'Powell' ? blocks.find((b) => b.cross === 'California').d : Infinity
  const pickup = route.street === 'Powell' ? blocks.find((b) => b.cross === 'Jackson').d : Infinity
  return {
    route,
    blocks,
    stops,
    end,
    roadEnd,
    at,
    track: trackLayout(route, end, at),
    drop,
    pickup,
    start: route.short ? 18 : 0,
  }
}
