#!/usr/bin/env node
/**
 * Set the version of every published package. Called by scripts/release.mjs;
 * they always release together, at the same version: the two npm packages and
 * the Python package, which also pins the CLI to the same `major.minor` line.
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

const python = 'packages/emoji-ascii-python';
const [major, minor] = version.split('.');
for (const [file, pattern, value] of [
  [`${python}/pyproject.toml`, /^version = ".*"$/m, `version = "${version}"`],
  [`${python}/src/emoji_ascii/__init__.py`, /^__version__ = ".*"$/m, `__version__ = "${version}"`],
  [`${python}/src/emoji_ascii/_run.py`, /^CLI_VERSION = ".*"$/m, `CLI_VERSION = "${major}.${minor}"`],
]) {
  const url = new URL(`../${file}`, import.meta.url);
  const text = await readFile(url, 'utf8');
  if (!pattern.test(text)) throw new Error(`No version line in ${file}`);
  await writeFile(url, text.replace(pattern, value));
}
console.log(`emoji-ascii (PyPI) -> ${version}`);
