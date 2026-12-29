import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import test from 'node:test';

test('should tolerate missing history only when versioning is off and preserve available releases', async t => {
  const themeConfig = {};
  globalThis.VITEPRESS_CONFIG = {userConfig: {themeConfig}};
  const original = childProcess.execSync;
  const devVersion = process.env.VPL_MVB_DEV_VERSION;
  delete process.env.VPL_MVB_DEV_VERSION;
  t.after(() => {
    if (devVersion !== undefined) process.env.VPL_MVB_DEV_VERSION = devVersion;
    childProcess.execSync = original;
    syncBuiltinESMExports();
    delete globalThis.VITEPRESS_CONFIG;
  });

  const failure = Object.assign(new Error('Git lookup failed'), {status: 128});
  let tags;
  childProcess.execSync = command => {
    if (tags !== undefined && command.includes('tag --list')) return tags;
    if (tags) return 'main';
    throw failure;
  };
  syncBuiltinESMExports();
  const {default: loader} = await import('../client/tags.data.js');
  const empty = {aliases: {}, extended: [], versions: []};
  assert.deepEqual(await loader.load(), empty);

  tags = '';
  themeConfig.multiVersionBuild = false;
  assert.deepEqual(await loader.load(), empty);
  themeConfig.multiVersionBuild = {};
  await assert.rejects(loader.load(), error => error === failure);

  tags = 'v1.0.0';
  themeConfig.multiVersionBuild = false;
  const data = await loader.load();
  assert.deepEqual(data.versions, [tags]);
  assert.equal(data.aliases.stable, tags);
  assert.equal(data.aliases.edge, tags);
});
