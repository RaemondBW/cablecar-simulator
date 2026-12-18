import { chromium, webkit } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const wk = process.argv.includes('--webkit')
const browser = await (wk ? webkit : chromium).launch(
  wk ? {} : { channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] },
)
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  page.setDefaultTimeout(18000)
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 220))
  })
  page.on('pageerror', (m) => console.log('error', m))
  await page.addInitScript(() => {
    window.strikes = 0
    window.peak = 0
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs(this.buffer?.duration - 1.48) < 0.008) window.strikes++
      return play.apply(this, args)
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (out, ...args) {
      if (out === this.context.destination && this instanceof DynamicsCompressorNode) {
        const analyser = this.context.createAnalyser()
        connect.call(this, analyser)
        window.context = this.context
        const wave = new Float32Array(2048)
        setInterval(() => {
          analyser.getFloatTimeDomainData(wave)
          window.peak = Math.max(window.peak, ...wave)
        }, 25)
      }
      return connect.call(this, out, ...args)
    }
  })
  await page.goto(pathToFileURL('dist/Cable Car Simulator.html').href)
  await page.waitForSelector('#load', { state: 'detached' })
  await page.waitForSelector('#lesson[data-stage=sound]')
  assert.equal(await page.evaluate(() => window.strikes), 0)
  assert.ok(await page.locator('#continue').isHidden())
  await page.tap('#testBell')
  await page.waitForSelector('#sound[aria-label="Mute sound"]')
  await page.waitForSelector('#continue')
  await page.waitForFunction(() => window.strikes === 1 && window.peak > 0.01)
  await page.tap('#testBell')
  await page.waitForFunction(() => window.strikes === 2)
  await page.tap('#sound')
  assert.ok(await page.locator('#continue').isHidden())
  await page.waitForTimeout(330)
  await page.evaluate(() => {
    window.peak = 0
  })
  await page.waitForTimeout(160)
  assert.ok(await page.evaluate(() => window.peak < 0.001))
  await page.tap('#testBell')
  await page.waitForFunction(() => window.strikes === 3 && window.peak > 0.01)
  await page.tap('#continue')
  await page.waitForSelector('#lesson[data-stage=grip]')
  await page.evaluate(() => {
    window.strikes = 0
  })
  console.log('Touch sound check, replay, mute and re-enable OK')
  assert.equal(await page.locator('header #practice').count(), 0)
  await page.tap('#help')
  await page.tap('[data-action="bell"]')
  await page.waitForSelector('.practice #bellStand')
  await page.waitForTimeout(550)
  await page.evaluate(() => {
    window.peak = 0
  })
  await page.touchscreen.tap(136, 588)
  await page.waitForTimeout(700)
  console.log(
    await page.evaluate(() => [
      window.strikes,
      window.context?.state,
      window.peak,
      document.querySelector('#count').textContent,
    ]),
  )
  assert.ok(await page.evaluate(() => window.peak > 0.01))
  await page.evaluate(() => window.context.suspend())
  await page.waitForSelector('#sound[aria-label="Enable sound"]')
  await page.touchscreen.tap(136, 588)
  await page.waitForFunction(() => window.strikes === 2 && window.context.state === 'running')
  await page.mouse.move(136, 593)
  await page.mouse.down()
  for (const y of [667, 592, 664, 594, 662]) await page.mouse.move(136, y, { steps: 2 })
  await page.mouse.up()
  await page.waitForFunction(() => window.strikes === 5)
  await page.waitForTimeout(380)
  assert.equal(await page.textContent('#count'), '5 strikes')
  await page.tap('#return')
  await page.waitForSelector('#lesson[data-stage=grip]')
  await page.touchscreen.tap(323, 322)
  await page.touchscreen.tap(323, 322)
  await page.waitForSelector('#lesson[data-stage=grip]')
  assert.equal(await page.locator('#keys button:visible').count(), 1)
  assert.ok(await page.locator('#schedule').isHidden())
  const gripHint = await page.locator('#handleHint').boundingBox()
  const handX = gripHint.x + gripHint.width / 2,
    handY = gripHint.y + gripHint.height + 48
  await page.mouse.move(handX, handY)
  await page.mouse.down()
  await page.mouse.move(handX, handY + 54, { steps: 4 })
  await page.waitForFunction(() => parseInt(document.querySelector('#grip').textContent) >= 40)
  await page.mouse.up()
  await page.tap('#continue')
  await page.waitForSelector('#lesson[data-stage=track]')
  await page.tap('#continue')
  await page.waitForSelector('#lesson[data-stage=foot]')
  const brakeTarget = page.locator('#keys button.target[data-key=Space]')
  const brakeBounds = await brakeTarget.boundingBox()
  assert.ok(brakeBounds && brakeBounds.width >= 96)
  await page.mouse.move(brakeBounds.x + 20, brakeBounds.y + 20)
  await page.mouse.down()
  await page.waitForFunction(
    () => document.querySelector('#handleHint').textContent === 'Foot brake · 100%',
  )
  await page.mouse.up()
  await page.waitForFunction(
    () => document.querySelector('#handleHint').textContent === 'Foot brake · Hold',
  )
  await page.tap('#lessonBack')
  await page.waitForSelector('#lesson[data-stage=track]')
  assert.equal(await brakeTarget.count(), 0)
  await page.tap('#continue')
  await page.waitForSelector('#lesson[data-stage=foot]')
  await page.tap('#continue')
  await page.waitForSelector('#lesson', { state: 'hidden' })
  await page.tap('#scoreboard')
  assert.equal(await page.textContent('dialog h2'), 'Score breakdown')
  assert.match(await page.textContent('dialog'), /This stop · Chestnut St/)
  await page.tap('dialog .primary')
  await page.tap('#schedule')
  assert.equal(await page.textContent('dialog h2'), 'Run schedule')
  assert.equal(await page.locator('.timetable tbody tr').count(), 4)
  assert.equal(await page.locator('.timetable .current td').first().textContent(), 'Chestnut St')
  await page.tap('dialog .primary')
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    assert.equal(await page.locator('#keys button:visible').count(), 1)
    assert.equal(await page.locator('#keys button:visible').getAttribute('data-key'), 'Space')
    const dash = await page.locator('#dashboard').boundingBox()
    const next = await page.locator('#next').boundingBox()
    const score = await page.locator('#scoreboard').boundingBox()
    assert.ok(score.x >= 0 && score.x + score.width <= width)
    assert.ok(score.y >= next.y + next.height || score.x + score.width <= dash.x)
    assert.ok(dash.y + dash.height < height * 0.35)
    for (const id of ['#speed', '#meters', '#grade', '#brake', '#grip']) {
      const gauge = await page.locator(id).boundingBox()
      assert.ok(
        gauge.y >= next.y + next.height - 1 && gauge.y + gauge.height <= dash.y + dash.height,
        id,
      )
      assert.ok(gauge.x >= dash.x && gauge.x + gauge.width <= dash.x + dash.width, id)
    }
    const bounds = await page.locator('#keys button:visible').boundingBox()
    assert.ok(bounds.y > height * 0.7)
    assert.ok(
      bounds.x > width * 0.62 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= height,
    )
  }
  const brake = page.locator('[data-key=Space]')
  const box = await brake.boundingBox()
  console.log(box)
  assert.ok(box.width >= 96 && box.height >= 58 && box.x + box.width <= 390)
  await page.mouse.move(box.x + 14, box.y + 20)
  await page.mouse.down()
  assert.ok(await brake.evaluate((e) => e.classList.contains('on')))
  await page.mouse.move(212, 460)
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('[data-key=Space]').classList.contains('on'))
  if (!wk) {
    const session = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const pedal = { id: 1, x: box.x + 32, y: box.y + 20 }
    const rope = { id: 2, x: 323, y: 322 }
    const count = await page.evaluate(() => window.strikes)
    await touch('touchStart', [pedal])
    await touch('touchStart', [pedal, rope])
    await touch('touchMove', [pedal, { ...rope, y: 385 }])
    await page.waitForFunction((n) => window.strikes > n, count)
    assert.ok(await brake.evaluate((e) => e.classList.contains('on')))
    await touch('touchEnd', [])
    await page.waitForFunction(
      () => !document.querySelector('[data-key=Space]').classList.contains('on'),
    )
  }
  console.log('mobile audio, restart, hand bell rolls, lesson, brake OK')
  const chooseGroup = async (name) => {
    await page.tap('#route')
    assert.equal(await page.locator('[data-runs] .option:visible').count(), 3)
    assert.ok(await page.getByRole('radio', { name: 'Routes' }).isChecked())
    await page.getByRole('radio', { name }).tap()
    assert.ok(await page.locator(`[data-runs="${name}"]`).isVisible())
  }
  await chooseGroup('Traffic')
  await page.tap('[data-action=waymo]')
  const cue = page.locator('#roadCue')
  await page.getByText('Waymo · Ring bell').waitFor()
  await page.touchscreen.tap(323, 322)
  await page.getByText('Waymo · Wait').waitFor()
  await page.getByText('Waymo clearing').waitFor()
  await cue.waitFor({ state: 'hidden' })
  console.log('Mobile bell clears the Waymo at Ellis')
  await chooseGroup('Chapters')
  await page.tap('[data-action=bends]')
  const swipePad = async () => {
    const pad = page.locator('#pushPad')
    await pad.waitFor({ state: 'visible' })
    const bounds = await pad.boundingBox()
    const x = bounds.x + 36,
      y = bounds.y + bounds.height - 28
    if (!wk) {
      const session = await page.context().newCDPSession(page)
      for (const [type, dy] of [
        ['touchStart', 0],
        ['touchMove', 45],
        ['touchEnd', 80],
      ])
        await session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ id: 1, x, y: y - dy }],
        })
      await session.detach()
    } else {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y - 65, { steps: 4 })
      await page.mouse.up()
    }
  }
  await swipePad()
  await page.waitForFunction(() => parseFloat(document.querySelector('#mph').textContent) > 1)
  assert.equal(await page.textContent('#grip'), 'Cable out')
  await page.waitForFunction(() => !document.querySelector('#times').textContent.startsWith('0:00'))
  await page.tap('#schedule')
  const frozen = await page.textContent('#times')
  await page.waitForTimeout(1100)
  assert.equal(await page.textContent('#times'), frozen)
  assert.equal(await page.locator('.timetable .current td').first().textContent(), 'Jackson St')
  await page.tap('dialog .primary')
  await chooseGroup('Practice')
  const market = process.argv.includes('--market')
  const departure = market ? 1 : -1
  await page.tap(market ? '[data-action=marketTable]' : '[data-action=table]')
  assert.equal(await page.textContent('#tableLocation'), market ? 'Powell & Market' : 'Hyde & Beach')
  await page.waitForSelector('#tableControls[data-phase=load]')
  const phase = () => page.locator('#tableControls').getAttribute('data-phase')
  await swipePad()
  await page.waitForFunction(() => parseInt(document.querySelector('#turnReadout').textContent) > 0)
  for (const expected of ['load', 'spin', 'exit']) {
    assert.equal(await phase(), expected)
    assert.equal(await page.locator('#tableControls button:visible').count(), 0)
    if (expected === 'spin') {
      assert.ok(await page.locator('#pushPad').isHidden())
      const points = await page
        .locator('#rimGuide path')
        .first()
        .evaluate((path) =>
          Array.from({ length: 17 }, (_, i) => {
            const { x, y } = path.getPointAtLength(path.getTotalLength() * (0.12 + i / 48))
            return { x, y }
          }),
        )
      if (market) points.reverse()
      await page.keyboard.press('p')
      await page.mouse.move(points[0].x, points[0].y)
      await page.mouse.down()
      await page.mouse.move(points.at(-1).x, points.at(-1).y, { steps: 12 })
      await page.mouse.up()
      await page.waitForTimeout(300)
      assert.equal(await page.textContent('#turnReadout'), '0° / 180°')
      const session = wk ? null : await page.context().newCDPSession(page)
      for (let count = 0; count < 18 && (await phase()) === 'spin'; count++) {
        if (wk) {
          await page.mouse.move(points[0].x, points[0].y)
          await page.mouse.down()
          for (const { x, y } of points.slice(1)) await page.mouse.move(x, y)
          await page.mouse.up()
        } else {
          for (const [i, p] of points.entries())
            await session.send('Input.dispatchTouchEvent', {
              type: i ? 'touchMove' : 'touchStart',
              touchPoints: [{ id: 1, ...p }],
            })
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        }
        await page.waitForTimeout(350)
        if (!count)
          assert.equal(
            await page.textContent('#turnStep'),
            market ? 'Sweep counterclockwise' : 'Sweep clockwise',
          )
      }
      await session?.detach()
      continue
    }
    // The car can coast into the next phase and hide the pad between taps.
    const pad = await page.locator('#pushPad').boundingBox()
    assert.ok(pad)
    for (let count = 0; count < 50 && (await phase()) === expected; count++) {
      await page.touchscreen.tap(pad.x + pad.width / 2, pad.y + pad.height / 2)
      await page.waitForTimeout(420)
    }
  }
  assert.equal(await phase(), 'done')
  const selected = () => page.locator('#points [aria-pressed=true]').getAttribute('data-branch')
  assert.equal(await selected(), String(departure))
  await page.tap('#points [data-branch="' + -departure + '"]')
  assert.equal(await selected(), String(-departure))
  await page.tap('#points [data-branch="' + departure + '"]')
  assert.equal(await selected(), String(departure))
  await page.waitForTimeout(450)
  assert.ok(await page.locator('#pushPad').isHidden())
  assert.equal(await page.locator('#tableControls button:visible').count(), 3)
  await page.tap('#turnDepart')
  await page.waitForSelector('#turntable', { state: 'hidden' })
  await page.waitForFunction(
    (stop) => document.querySelector('#stop').textContent === stop,
    market ? 'O’Farrell St' : 'North Point St',
  )
  assert.equal(
    await page.textContent('#direction'),
    market ? 'To Fisherman’s Wharf' : 'To Powell & Market',
  )
  await page.keyboard.down('w')
  await page.waitForFunction(() => parseFloat(document.querySelector('#mph').textContent) > 1)
  await page.keyboard.up('w')
  await chooseGroup('Chapters')
  await page.tap('[data-action=downtown]')
  await page.waitForFunction(() => document.querySelector('#stop').textContent === 'Geary St')
  await page.tap('#schedule')
  assert.deepEqual(await page.locator('.timetable tbody tr td:first-child').allTextContents(), [
    'Geary St · Union Square',
    'O’Farrell St',
    'Market St',
  ])
  console.log('Push on, rotate, lock, push off, return and downtown schedule OK')
  await page.tap('dialog .primary')
  await chooseGroup('Chapters')
  await page.tap('[data-action=lombard]')
  await page.waitForFunction(() => document.querySelector('#tip').textContent.includes('View Lombard'))
  const atLombard = await page.textContent('#times')
  await page.tap('#tip')
  await page.waitForSelector('body.overlook #return')
  assert.ok(await page.locator('#dashboard').isHidden())
  await page.tap('#return')
  await page.waitForSelector('#dashboard')
  assert.equal(await page.textContent('#times'), atLombard)
  assert.equal(await page.textContent('#stop'), 'Chestnut St')
  await page.keyboard.down('w')
  await page.waitForFunction(() => parseFloat(document.querySelector('#mph').textContent) > 1)
  await page.keyboard.up('w')
  assert.doesNotMatch(await page.textContent('#tip'), /View Lombard/)
  console.log('Lombard overlook, return to the cab and departure OK')
} finally {
  await browser.close()
}
