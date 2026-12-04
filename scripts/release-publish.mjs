#!/usr/bin/env node
/**
 * Publish both packages to npm. Called by semantic-release (`publishCmd`)
 * after the versions are set and the packages are built.
 *
 * `pnpm pack` turns the CLI's `workspace:*` dependency into the real version;
 * `npm publish` then uploads the tarball through npm trusted publishing (OIDC
 * from GitHub Actions: no token, provenance added automatically). A version
 * already on npm is skipped, so a re-run never fails half-way.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = mkdtempSync(join(tmpdir(), 'emoji-ascii-release-'));
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

for (const dir of ['packages/emoji-ascii', 'packages/emoji-ascii-cli']) {
  const { name, version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  try {
    execFileSync('npm', ['view', `${name}@${version}`, 'version'], { stdio: 'pipe' });
    console.log(`${name}@${version} is already on npm: skipping`);
    continue;
  } catch {
    // Not published yet.
  }
  run('pnpm', ['pack', '--pack-destination', out], { cwd: dir });
  run('npm', ['publish', join(out, `${name}-${version}.tgz`), '--access', 'public']);
}
