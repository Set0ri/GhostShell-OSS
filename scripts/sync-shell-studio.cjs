#!/usr/bin/env node
// Keep old automation from copying Atelier back into a registry checkout.
console.error('Shell Atelier lives in GhostShell OSS. Run node scripts/pull-shelldex.cjs to refresh the public catalog.');
process.exitCode = 1;
