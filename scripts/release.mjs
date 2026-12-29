#!/usr/bin/env node
/**
 * Release both packages at the next version. Run by the Release workflow
 * (`.github/workflows/release.yml`), which you start by hand on GitHub.
 *
 *   node scripts/release.mjs patch|minor|major
 *
 * 1. Computes the version from the latest `v*` tag.
 * 2. Sets it in every package (scripts/release-version.mjs) and adds a CHANGELOG.md section built
 *    from the commit messages since that tag (Conventional Commits).
 * 3. Publishes both packages to npm (scripts/release-publish.mjs).
 * 4. Commits, tags `vX.Y.Z`, pushes, and creates the GitHub release.
 * 5. The workflow's next job publishes the Python package from that tag.
 *
 * Expects the packages to be built and tested already.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const bump = process.argv[2];
if (!['patch', 'minor', 'major'].includes(bump)) {
  console.error('Usage: node scripts/release.mjs patch|minor|major');
  process.exit(1);
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

const last = git('describe', '--tags', '--abbrev=0', '--match', 'v*');
const [major, minor, patch] = last.slice(1).split('.').map(Number);
const version =
  bump === 'major' ? `${major + 1}.0.0` : bump === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
const tag = `v${version}`;

// Release notes from the commit subjects since the last release.
const sections = { feat: 'Features', fix: 'Fixes', perf: 'Performance' };
const groups = { Features: [], Fixes: [], Performance: [], Breaking: [] };
for (const subject of git('log', `${last}..HEAD`, '--no-merges', '--format=%s').split('\n').filter(Boolean)) {
  const m = subject.match(/^(\w+)(\([^)]*\))?(!)?:\s*(.+)$/);
  if (!m) continue;
  const [, type, scope, bang, text] = m;
  const line = `- ${scope ? `**${scope.slice(1, -1)}:** ` : ''}${text}`;
  if (bang) groups.Breaking.push(line);
  else if (sections[type]) groups[sections[type]].push(line);
}
const body = Object.entries(groups)
  .filter(([, lines]) => lines.length)
  .map(([title, lines]) => `### ${title}\n${lines.join('\n')}`)
  .join('\n\n') || 'Maintenance release.';
const notes = `## ${version} — ${new Date().toISOString().slice(0, 10)}\n\n${body}\n`;

const changelog = readFileSync('CHANGELOG.md', 'utf8');
writeFileSync('CHANGELOG.md', changelog.replace(/^# Changelog\n+/, `# Changelog\n\n${notes}\n`));
run('node', ['scripts/release-version.mjs', version]);

run('node', ['scripts/release-publish.mjs']);

run('git', [
  'add',
  'CHANGELOG.md',
  'packages/emoji-ascii/package.json',
  'packages/emoji-ascii-cli/package.json',
  'packages/emoji-ascii-python/pyproject.toml',
  'packages/emoji-ascii-python/src/emoji_ascii/__init__.py',
  'packages/emoji-ascii-python/src/emoji_ascii/_run.py',
]);
run('git', ['commit', '-m', `chore(release): ${version}`]);
run('git', ['tag', tag]);
run('git', ['push', 'origin', 'HEAD', tag]);
run('gh', ['release', 'create', tag, '--title', tag, '--notes', body]);
// The PyPI job publishes from this tag.
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\n`, { flag: 'a' });
console.log(`Released ${version}`);
