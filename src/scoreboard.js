import { smoothBonus } from './ride.js'
import { basePoints, bellBonus, incidentCost, perfectStop } from './scoring.js'
import { punctualityBonus, tolerance } from './schedule.js'

// Damage takes priority even if the run ends or a stop is missed on this frame.
export function scoreDisplay(run) {
  const hit = run.lastDamage
  if (hit && run.time - hit.time < 3)
    return { loss: hit.amount, label: hit.label, value: '' }

  const plan = run.schedule
  const last = plan.rows[plan.completed - 1]
  if (
    last &&
    (run.boarding || !plan.next || (last.status === 'Missed' && run.time - last.scoredAt < 3))
  ) {
    const { points, served } = last.score
    return {
      label: !served ? 'Missed stop' : points === perfectStop ? 'Perfect stop' : 'Stop earned',
      value: points ? '+' + points + ' pts' : '0 pts',
      complete: served,
    }
  }
  const { bell, rough } = run.stopScore
  return {
    label: bell ? '+' + bell + ' Bell' : 'This stop',
    value: 'Up to ' + (perfectStop - (rough ? smoothBonus : 0)) + ' pts',
    bell,
  }
}

export function scoreboard(button) {
  const total = button.querySelector('#score')
  const label = button.querySelector('#scoreChange')
  const value = button.querySelector('#stopValue')
  let previous = ''
  return (run) => {
    button.hidden = !run.schedule
    if (button.hidden) return
    const display = scoreDisplay(run)
    const { loss, complete, bell } = display
    const change = (loss ? '−' + loss + ' ' : '') + display.label
    const stamp = [run.score, change, display.value].join('/')
    if (stamp === previous) return
    previous = stamp
    total.textContent = run.score.toLocaleString('en-US')
    total.classList.toggle('lost', run.score < 0)
    if (
      loss &&
      !label.textContent.endsWith(display.label) &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      label.animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 300 })
    label.textContent = change
    value.textContent = display.value
    button.dataset.tone = loss ? 'loss' : complete || bell ? 'gain' : ''
    value.classList.toggle('earned', !!complete && display.value !== '0 pts')
  }
}

function line(text, amount, style = '') {
  return `<div class="scoreLine"><span>${text}</span><b class="${style}">${amount}</b></div>`
}

function itemize(result) {
  if (result.served === false) return '<p>Missed stop. No points earned.</p>'
  function bonus(name, amount, possible, unavailable = false) {
    if (amount) return line(name, '+' + amount, 'earned')
    const missed = result.served || unavailable
    return line(name, missed ? 'Missed +' + possible : 'Up to +' + possible, 'optional')
  }
  return (
    bonus('Accuracy', result.accuracy, basePoints) +
    bonus('Bell near stop', result.bell, bellBonus) +
    bonus('Smooth stop', result.smoothBonus, smoothBonus, result.rough) +
    bonus('On time', result.timeBonus, punctualityBonus)
  )
}

export function pointsLost(run) {
  return run.damageLog.reduce((sum, hit) => sum + hit.amount, 0)
}

export function scoreBreakdown(run) {
  const plan = run.schedule
  const history = plan.history.reverse()
  const lost = pointsLost(run)
  const damages = run.damageLog.slice().reverse()
    .map(({ label, amount, where }) => line(label + ' · ' + where, '−' + amount, 'lost'))
    .join('')
  const showCurrent = plan.next && !run.boarding && !run.ended && !run.fault && !run.crash && !run.slot
  const stops = history
    .map(
      ({ name, status, score }, index) => `
    <details class="stopResult" ${index === 0 ? 'open' : ''}>
      <summary><span>${name}<small>${status}</small></span>
        <b class="${score.points ? 'earned' : 'optional'}">${score.points ? '+' : ''}${score.points} pts</b>
      </summary>
      ${itemize(score)}
    </details>`,
    )
    .join('')
  return `
    <div class="scoreTotals">
      <span>Run score<b class="${run.score < 0 ? 'lost' : ''}">${run.score.toLocaleString('en-US')} pts</b></span>
      <span>Points lost<b class="${lost ? 'lost' : ''}">${lost ? '−' + lost : '0'} pts</b></span>
    </div>
    ${damages ? '<h3>Damage charged</h3>' + damages : ''}
    ${showCurrent ? `<h3>This stop · ${plan.next.name}</h3>${itemize(run.stopScore)}` : ''}
    ${stops ? '<h3>Completed stops</h3>' + stops : ''}
    <h3>How to earn ${perfectStop} points</h3>
    <p>Stop on the marker for ${basePoints} points. Ring the bell near the stop for +${bellBonus} and arrive within ${tolerance} seconds of schedule for +${punctualityBonus}.</p>
    <p>Earn +${smoothBonus} for a smooth stop. Ease off the track brake and finish gently with the pedal. A passenger complaint cancels this bonus.</p>
    <p>Accuracy drops by 8 points per metre off target. A missed stop earns zero.</p>
    <h3>Damage</h3>
    <p>Damage comes straight out of your score, even below zero. Each percent of cable damage costs 1 point. A collision, derailment, grip failure or brake failure costs ${incidentCost} points.</p>
    <p>Speed alone costs nothing. Release the grip before rolling faster than the cable to avoid damaging it.</p>`
}
