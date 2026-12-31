// Prints one version's CHANGELOG entry and the install steps, used as the GitHub release notes.
import { readFileSync } from 'node:fs';

const version = process.argv[2];
const section = readFileSync('CHANGELOG.md', 'utf8')
  .split(/^## /m)
  .slice(1)
  .find((s) => s.startsWith(`${version} `));
if (!section) throw new Error(`CHANGELOG.md has no entry for ${version}`);
console.log(section.slice(section.indexOf('\n')).trim());
console.log(`
## Install on a Mac

1. Download the .dmg below, open it and drag **Locked In** into **Applications**.
2. First launch only: macOS blocks apps without a paid Apple signature. Try to open it once, then go to **System Settings → Privacy & Security** and click **Open Anyway**.`);
