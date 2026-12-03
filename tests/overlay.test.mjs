import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildOverlayBootstrapScript, WIDGET_VERSION } from '../sidecars/agy_meter/overlay.mjs';

describe('overlay bootstrap script', () => {
  it('compiles cleanly as valid JavaScript with matching version and zero external URLs', () => {
    const src = buildOverlayBootstrapScript();
    assert.ok(src.includes(WIDGET_VERSION));
    assert.ok(!/https?:\/\//i.test(src), 'Overlay script must not reference external URLs');
    // Verify syntax parses cleanly without execution
    assert.doesNotThrow(() => new vm.Script(src));
  });
});
