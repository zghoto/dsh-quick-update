/**
 * The bridge to the page, run as the real code.
 *
 * DSH 0.3 keeps the page's face in the slot entry, so the plugin reads it
 * there. The helper is taken from the source and run against a fake slot
 * service, so the check is about what it does rather than what it says.
 */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

/**
 * The source of one block, from its start line to the line that closes it.
 *
 * @param {string} start - the line the block starts with.
 * @returns {string} the block's source.
 */
function extract(start) {
  const lines = source.split('\n');
  const first = lines.findIndex((line) => line.includes(start));
  assert.notEqual(first, -1, `${start} must exist`);
  let end = first;
  let depth = 0;
  let begun = false;
  for (; end < lines.length; end += 1) {
    for (const ch of lines[end]) {
      if (ch === '{') {
        depth += 1;
        begun = true;
      } else if (ch === '}') {
        depth -= 1;
      }
    }
    if (begun && depth === 0 && end > first) break;
  }
  return lines.slice(first, end + 1).join('\n');
}

const helper = extract('const findSlotBridge = () =>');

/** A face that is complete enough for the helper to accept. */
/**
 * Run the helper against a fake slot service.
 *
 * @param {string} entries - the body that builds what `slots.entries` returns.
 * @returns what the helper found, and the face it found it on.
 */
function bridgeOf(entries) {
  const factory = new Function(`
    const face = {
      checkVersions: () => {},
      ensureVersions: () => {},
      openUpdate: () => {},
      runUpdate: () => {},
      hooks: { pluginManager: { getSnapshot: () => ({ packages: [] }) } },
    };
    let injectedSlots = { entries: () => (${entries}) };
    ${helper}
    return { found: findSlotBridge(), face };
  `);
  return factory();
}

/* The page's own entry is found (DSH 0.3 StoredEntry puts `inject` on the entry itself). */
const first = bridgeOf("[{ options: { key: 'plugins' }, inject: () => face }]");
assert.ok(first.found !== null, "the page's entry must be found");
assert.equal(first.found.actions, first.face, "the face must be the page's own");
assert.equal(
  first.found.store,
  first.face.hooks.pluginManager,
  "the store must be the page's own",
);

/* Another occupant of the same slot is not the page. */
assert.equal(
  bridgeOf("[{ options: { key: 'something-else' }, inject: () => face }]").found,
  null,
  'another occupant must not be taken for the page',
);

/* An entry without an inject function is skipped. */
assert.equal(
  bridgeOf("[{ options: { key: 'plugins' } }]").found,
  null,
  'an entry that keeps no face must be skipped',
);

/* An entry whose inject is wrongly nested inside options is skipped. */
assert.equal(
  bridgeOf("[{ options: { key: 'plugins', inject: () => face } }]").found,
  null,
  'options.inject is not the DSH 0.3 StoredEntry shape',
);

/* An entry whose inject throws is skipped, not fatal. */
assert.equal(
  bridgeOf("[{ options: { key: 'plugins' }, inject: () => { throw new Error('gone'); } }]").found,
  null,
  'an entry whose face cannot be built must be skipped',
);

/* An entry whose face is incomplete is skipped. */
assert.equal(
  bridgeOf("[{ options: { key: 'plugins' }, inject: () => ({ checkVersions: () => {} }) }]").found,
  null,
  'an incomplete face must be skipped',
);

/* An entry whose face keeps no store is skipped: the row states cannot be
   honest without the snapshot. */
assert.equal(
  bridgeOf("[{ options: { key: 'plugins' }, inject: () => ({ ...face, hooks: {} }) }]").found,
  null,
  'a face without a store must be skipped',
);

/* No slot service at all is not fatal. */
const withoutSlots = new Function(`
  let injectedSlots = null;
  ${helper}
  return findSlotBridge();
`);
assert.equal(withoutSlots(), null, 'without the slot service there is no bridge');

console.log('page bridge: all checks passed');
