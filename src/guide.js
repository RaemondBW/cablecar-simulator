import { damagePercent } from './cable.js'

// Simplified section through a bottom grip, viewed along the street slot.
export function gripDemo(run) {
  const state = run.dropped ? 0 : !run.grip ? 1 : run.grip < 0.99 ? 2 : 3
  const texts = [
    'Fully forward, the jaws spread far enough to drop the rope. A pickup must lift it back into the grip.',
    'Upright, the jaws keep the rope inside the grip. It runs freely, even when the car is stopped.',
    'A partial pull applies less pressure. The car accelerates more gradually and may slip downhill. Even a light grip can reach cable speed on level track.',
    'Pulled back, the dies squeeze the rope. As the car reaches cable speed, the rope stops slipping through the grip.',
  ]
  const card = document.createElement('section')
  card.className = 'diagram'
  card.innerHTML = `<svg viewBox="0 0 408 148" role="img" aria-label="Cross section of the grip and cable under the street">
  <defs>
   <linearGradient id="steel"><stop stop-color="#68737d"/><stop offset=".5" stop-color="#dce0df"/><stop offset="1" stop-color="#828c94"/></linearGradient>
   <linearGradient id="copper"><stop stop-color="#b37136"/><stop offset=".5" stop-color="#ffde8f"/><stop offset="1" stop-color="#bd7936"/></linearGradient>
   <pattern id="earth" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#ffffff22"/></pattern>
   <g id="half"><path fill="url(#steel)" d="M187 32h17v12l-16 15v38h14v8h-27V54l12-14Z"/><path d="M188 67h9v29h-9z" fill="url(#copper)"/><circle cx="182" cy="58" r="3" fill="#3d4449"/></g>
  </defs>
  <path d="M0 12H191V31H0M217 12H408V31H217" fill="#62635f"/>
  <path d="M0 31H137V148H0 M271 31H408V148H271" fill="url(#earth)"/>
  <path d="M0 12H191M217 12H408" stroke="#aaa9a0" stroke-width="3"/>
  <path d="M198 0h12v32h26v13h-64V32h26z" fill="url(#steel)"/>
  <g class="leftJaw"><use href="#half"/></g><g transform="translate(408,0) scale(-1,1)"><g class="leftJaw"><use href="#half"/></g></g>
  <g id="rope"><circle cx="204" cy="81" r="13.4" fill="#383d42" stroke="#ffcf76"/>
  ${Array.from({ length: 7 }, (_, i) => '<circle cx="' + (204 + (i === 6 ? 0 : 8 * Math.cos((i * Math.PI) / 3))) + '" cy="' + (81 + (i === 6 ? 0 : 8 * Math.sin((i * Math.PI) / 3))) + '" r="3.7" fill="url(#steel)"/>').join('')}</g>
  <g fill="#d7d7d1" font-size="12" font-family="Inter Variable,sans-serif"><text x="22" y="61">Grip jaws</text><text x="298" y="95">Steel cable</text><text x="299" y="24" fill="white" font-size="10">Street</text></g>
  <path d="M85 57h68l14 13M290 91h-43l-18 6" stroke="#ffcf76" fill="none"/>
 </svg>
 <div>${['Drop cable', 'Run free', 'Light grip', 'Full grip'].map((x, i) => '<button data-pos="' + i + '">' + x + '</button>').join('')}</div><p></p>`
  const set = (i) => {
    card.style.setProperty('--gap', [26, 13, 7, 6][i] + 'px')
    card.style.setProperty('--drop', i === 0 ? '49px' : '0px')
    card.querySelector('p').textContent = texts[i]
    card.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.pos === i))
  }
  card.onclick = (e) => {
    if (e.target.dataset.pos) set(+e.target.dataset.pos)
  }
  set(state)
  return card
}

// This readout pauses the game. All wear percentages refer to the
// simulator's inspection limits, not real service measurements.
export function inspection(run, controls = true) {
  const e = run.equipment
  const gauge = (name, value, n = Math.round(100 * value)) => {
    return (
      '<div class="condition"><strong>' +
      name +
      '</strong><span>' +
      n +
      '%</span><meter min="0" max="1" low=".4" high=".75" optimum="0" value="' +
      value +
      '"></meter></div>'
    )
  }
  const ropes = Object.keys(e.damage).filter((name) => name === run.rope || e.damage[name] > 0)
  const summary = [
    gauge('Grip heat', e.heat),
    gauge('Grip die wear', e.wear),
    ...ropes.map((name) => gauge(name + ' cable damage', e.damage[name], damagePercent(e.damage[name]))),
    gauge('Track block wear', e.trackWear),
    gauge('Wheel shoe wear', e.wheelWear),
  ].join('')
  const load = run.dropped
    ? 'Cable out'
    : run.locked
      ? 'Cable held'
      : run.grip
        ? 'Sliding'
        : 'Running free'
  const disabled = run.grip || run.v || run.slot || run.fault
  const adjustment = controls
    ? '<h3>Grip adjustment</h3><div class="adjust">' +
      ['Loose', 'Set', 'Tight']
        .map(
          (text, i) =>
            '<button data-action="adjust' +
            i +
            '" aria-pressed="' +
            (i === e.adjustment) +
            '" ' +
            (disabled ? 'disabled' : '') +
            '>' +
            text +
            '</button>',
        )
        .join('') +
      '</div><p>' +
      (disabled ? 'Stop and release the grip to adjust it. ' : '') +
      'Loose jaws give less traction. Too tight and the lever cannot travel far enough. Set gives the best hold in this simulation.</p>'
    : ''
  return (
    '<section class="inspection">' +
    (controls
      ? '<p><b>' +
        run.rope +
        ' line · ' +
        load +
        '</b><br>' +
        Math.round(e.slipPower / 1000) +
        ' kW of friction heat · ' +
        (run.gripForce / 1000).toFixed(1) +
        ' kN available pull</p>'
      : '') +
    summary +
    (e.faults.length ? '<p>' + e.faults.join('<br>') + '</p>' : '') +
    '<small>Simulated readings. Heat dissipates over time. Damage and wear carry over to the return trip.</small>' +
    adjustment +
    '</section>'
  )
}

export function incident(run) {
  const { cause, rope, location, speed } = run.fault
  const tips = {
    'Forced cable release':
      'The cable hit the bumper at ' +
      location +
      '. Open the jaws fully before the let-go marker. An upright lever still holds the rope inside.',
    'Skinning cable':
      'The car outran the moving cable. The jaws scraped the rope as you tried to slow down. Release the grip and use the brakes for speed control.',
    'Rope damaged by slip':
      'The cable kept sliding through loaded jaws. Release the grip when braking or stopped.',
    'Grip overheated':
      'Friction overheated the grip. Ease into starts and use the brakes to hold a stopped car.',
    'Brake linings worn out':
      'The crew must replace the worn braking surfaces before continuing. Avoid dragging the brakes against a held cable.',
    'Grip dies worn out':
      'The metal faces that squeeze the rope need replacement. Reduce prolonged slipping and check the grip adjustment.',
  }
  return (
    '<p><b>' +
    cause +
    ' · ' +
    rope +
    ' cable · ' +
    Math.abs(speed).toFixed(1) +
    ' mph</b></p><p>' +
    tips[cause] +
    '</p><p>The crew has stopped the car for inspection.</p>' +
    inspection(run, false)
  )
}
