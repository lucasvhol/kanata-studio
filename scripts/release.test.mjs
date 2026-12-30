import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { checkTag, filesFor, isSigned, manifest, notesFor, publishedName, releasePage, REPO } from './release.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const config = JSON.parse(read('src-tauri/tauri.conf.json'));

describe('this version', () => {
  it('is the same everywhere', () => {
    expect(JSON.parse(read('package.json')).version).toBe(config.version);
    expect(/^version = "(.*)"$/m.exec(read('Cargo.toml'))[1]).toBe(config.version);
  });

  it('has a text in the changelog', () => {
    expect(notesFor(config.version, read('CHANGELOG.md'))).toBeTruthy();
  });

  it('looks for updates where they are published', () => {
    expect(config.plugins.updater.endpoints).toEqual([`https://github.com/${REPO}/releases/latest/download/latest.json`]);
    expect(read('src-tauri/src/update.rs')).toContain('"windows-x86_64-portable"');
  });
});

describe('checkTag', () => {
  it('only accepts tags of the version', () => {
    checkTag('v1.2.3', '1.2.3', false);
    checkTag('v1.2.3', '1.2.3', true);
    checkTag('v1.2.3-beta.1', '1.2.3', true);
    for (const [tag, prerelease] of [['v1.2.3-beta.1', false], ['v1.2.4', true], ['1.2.3', false], ['v1.2.30', true], ['-x', true], ['v1.2.3-a b', true]]) {
      expect(() => checkTag(tag, '1.2.3', prerelease), tag).toThrow('does not fit');
    }
  });
});

describe('notesFor', () => {
  const changelog = '# Changelog\r\n\r\nIntro\r\n\r\n## 1.1.0\r\n\r\nNewer\r\n\r\n### New\r\n\r\n- A\r\n\r\n## 1.0.0\r\n\r\nOlder\r\n\r\n## 0.9.0\r\n';

  it('finds the text of one version', () => {
    expect(notesFor('1.1.0', changelog)).toBe('Newer\n\n### New\n\n- A');
    expect(notesFor('1.0.0', changelog)).toBe('Older');
  });

  it('fails without a text', () => {
    expect(() => notesFor('0.9.0', changelog)).toThrow('no text');
    expect(() => notesFor('1.0', changelog)).toThrow('no text');
  });
});

it('tells installed copies where each file is', () => {
  const m = manifest('v1.2.3', '1.2.3', 'Notes', { 'windows-x86_64-nsis': 'a', 'windows-x86_64-msi': 'b', 'windows-x86_64-portable': 'c' });
  const base = `https://github.com/${REPO}/releases/download/v1.2.3/Kanata.Studio_1.2.3_`;
  expect(m).toEqual({
    version: '1.2.3',
    notes: 'Notes',
    platforms: {
      'windows-x86_64-nsis': { signature: 'a', url: `${base}x64-setup.exe` },
      'windows-x86_64-msi': { signature: 'b', url: `${base}x64_en-US.msi` },
      'windows-x86_64-portable': { signature: 'c', url: `${base}x64-portable.zip` },
      'windows-x86_64': { signature: 'a', url: `${base}x64-setup.exe` },
    },
  });
});

it('names every file on the release page', () => {
  const page = releasePage('1.2.3', 'Notes');
  expect(page).toMatch(/^Notes\n/);
  for (const { from } of Object.values(filesFor('1.2.3'))) expect(page).toContain(`\`${publishedName(from)}\``);
});

it('recognises files that installed copies would refuse', () => {
  const pair = () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const raw = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url');
    return { privateKey, id: raw.subarray(0, 8), text: encode(['untrusted comment: x', Buffer.concat([Buffer.from('Ed'), raw.subarray(0, 8), raw]).toString('base64'), '']) };
  };
  const encode = (lines) => Buffer.from(lines.join('\n')).toString('base64');
  const signFile = (file, key, note) => {
    const sig = sign(null, createHash('blake2b512').update(file).digest(), key.privateKey);
    const seal = sign(null, Buffer.concat([sig, Buffer.from(note)]), key.privateKey);
    return encode(['untrusted comment: x', Buffer.concat([Buffer.from('ED'), key.id, sig]).toString('base64'), `trusted comment: ${note}`, seal.toString('base64'), '']);
  };

  const [mine, other, file] = [pair(), pair(), Buffer.from('program')];
  const note = 'timestamp:1\tfile:x.exe\tversion:1.2.3';
  const signature = signFile(file, mine, note);
  expect(isSigned(file, signature, mine.text, '1.2.3')).toBe(true);
  expect(isSigned(file, signature, other.text, '1.2.3')).toBe(false);
  expect(isSigned(file, signature, mine.text, '1.2.4')).toBe(false);
  expect(isSigned(Buffer.from('changed'), signature, mine.text, '1.2.3')).toBe(false);
  expect(isSigned(file, signFile(file, mine, 'timestamp:1\tfile:x.exe'), mine.text, '1.2.3')).toBe(false);
});
