#!/usr/bin/env node
/**
 * Set the version of both published packages. Called by semantic-release
 * (`prepareCmd`) with the version it computed from the commit messages; the
 * two packages always release together, at the same version.
 *
 *   node scripts/release-version.mjs 1.2.3
 */
import { readFile, writeFile } from 'node:fs/promises';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version ?? '')) {
  console.error(`Expected a semver version, got ${JSON.stringify(version)}`);
  process.exit(1);
}

for (const dir of ['packages/emoji-ascii', 'packages/emoji-ascii-cli']) {
  const file = new URL(`../${dir}/package.json`, import.meta.url);
  const pkg = JSON.parse(await readFile(file, 'utf8'));
  pkg.version = version;
  await writeFile(file, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`${pkg.name} -> ${version}`);
}
