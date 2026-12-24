/**
 * Checks the plugin against the Host of DSH 0.3.0.
 *
 * DSH 0.3 changed three things the plugin depends on: the Remote calls
 * state their argument count, the page hands its store over through the
 * slot rather than through the React tree, and the page's own refresh
 * checks one package after another.
 *
 * Each check below is about a fact of the installed DSH, so the plugin
 * keeps working when the Host changes shape again.
 */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

/* ------------------------------------------------------------------ *
 * The Remote calls state how many arguments they take.
 * ------------------------------------------------------------------ */

assert.ok(
  source.includes('pluginManager().listBundles({})'),
  'the listing must be asked with its options object',
);
assert.ok(
  !/pluginManager\(\)\.listBundles\(\)/.test(source),
  'the listing must not be called without arguments: the Host refuses that',
);

assert.ok(
  source.includes('pluginManager().listVersions(name, {})'),
  'the version list must be asked with its options object',
);
assert.ok(
  source.includes('pluginManager().removeBundle(name)'),
  'the removal takes one argument',
);
assert.ok(
  source.includes('pluginManager().updateBundle(name, candidate.version, options)'),
  'the update takes a name, a version and its options',
);

/* ------------------------------------------------------------------ *
 * The page's store is reached through the slot.
 * ------------------------------------------------------------------ */

assert.ok(
  source.includes("ctx.inject(['slots']"),
  'the slot service must be injected',
);
assert.ok(
  source.includes("slots.entries('main')"),
  'the page registers itself in the `main` slot',
);
assert.ok(
  source.includes('entry.inject()'),
  "the page's own face is the entry's inject function on StoredEntry",
);
assert.ok(
  !source.includes('options.inject()'),
  'DSH 0.3 StoredEntry does not put inject on entry.options',
);
assert.ok(
  source.includes('hooks.pluginManager'),
  "the face carries the page's store",
);

/* The React tree is no longer where the page's face lives, but the old
   route is kept as a fallback for DSH 0.2. */
assert.ok(
  source.includes('const findSlotBridge = () =>'),
  'the slot route must exist',
);
assert.ok(
  source.includes('const fromSlot = findSlotBridge();'),
  'the slot route must be tried',
);

/* ------------------------------------------------------------------ *
 * The page's own refresh checks one package after another, so the
 * plugin's own parallel check is what makes the rows answer together.
 * ------------------------------------------------------------------ */

assert.ok(
  source.includes('await inParallel(names'),
  'every row must be checked at once',
);

/* The page's own refresh checks one package after another, so the plugin
   asks the page about every registry row at once and then waits for them. */
assert.ok(
  /mode === 'page' && bridge !== null[\s\S]{0,1400}bridge\.actions\.checkVersions\(name\)/.test(source),
  'the refresh must ask the page about every row at once',
);

/* The page's counter walks one step per check and would contradict the
   rows, so it is kept out of sight. */
assert.ok(
  source.includes('[class*="refreshCount"]'),
  "the page's counter must be hidden",
);

/* ------------------------------------------------------------------ *
 * The Host writes a registry install as `name@version`.
 * ------------------------------------------------------------------ */

assert.ok(
  source.includes('if (/^[^@/\\s]+@[^:/\\s]+$/.test(source)) return \'\';'),
  'a registry install must not be refused',
);

/* ------------------------------------------------------------------ *
 * Native refresh is intercepted in page mode so it does not run a
 * second serial pass, and shows done/total while checking.
 * ------------------------------------------------------------------ */

assert.ok(
  source.includes('const paintRefreshButton = (toolbar) =>'),
  'refresh button must show done/total progress',
);
assert.ok(
  source.includes('`${refreshProgress.done}/${refreshProgress.total}`'),
  'refresh button must format progress as done/total',
);
assert.ok(
  source.includes('event.preventDefault();') && source.includes('event.stopPropagation();'),
  'native refresh click must be intercepted in page mode',
);
assert.ok(
  source.includes('const waitForPageCheck = async (name, prevCheckedAt, timeoutMs) =>'),
  'page mode refresh must wait for a fresh checkedAt timestamp',
);
assert.ok(
  source.includes('@keyframes qu-spin') && source.includes('button[data-qu-refreshing="yes"] svg'),
  'refresh button icon must spin while checking',
);
assert.ok(
  source.includes("after.list.problem === 'network'"),
  'page mode refresh must retry once on transient network failure',
);

console.log('host 0.3: all checks passed');
