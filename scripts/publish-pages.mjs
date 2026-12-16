// Keep the Pages repository separate so publishing never transfers source history.
import { execFileSync } from 'node:child_process'
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const remote = 'git@github.com:RaemondBW/sf-cable-car.git'
const site = await mkdtemp(join(tmpdir(), 'cable-car-pages-'))
const git = (...args) => execFileSync('git', args, { cwd: site, encoding: 'utf8' })

try {
  git('clone', '--depth=1', '--single-branch', remote, '.')
  await copyFile('dist/Cable Car Simulator.html', join(site, 'index.html'))
  await writeFile(join(site, '.nojekyll'), '')
  git('add', '--', 'index.html', '.nojekyll')
  if (git('diff', '--cached', '--name-only').trim()) {
    git('commit', '-m', 'Publish San Francisco Cable Car Simulator')
    git('push', 'origin', 'HEAD:main')
    console.log('Published Pages commit', git('rev-parse', 'HEAD').trim())
  } else {
    console.log('The Pages repository already has this build.')
  }
} finally {
  await rm(site, { recursive: true, force: true })
}
