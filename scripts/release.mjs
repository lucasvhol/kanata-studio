// Prepares a release. The Release workflow runs this:
//   node scripts/release.mjs check v0.1.2 [--prerelease]   before building
//   node scripts/release.mjs prepare v0.1.2                after building
// `prepare` puts everything to publish into target/release/publish, and the
// text of the release page into target/release/notes.md.
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');

export const REPO = 'lucasvhol/kanata-studio';

/** Throws if the tag does not belong to this version. */
export function checkTag(tag, version, prerelease) {
  // Windows installers only allow plain numbers, so v0.2.0-beta.1 is built as 0.2.0.
  const [number, ...suffix] = tag.split('-');
  if (number === `v${version}` && (!suffix.length || (prerelease && /^[\w.-]+$/.test(suffix.join('-'))))) return;
  throw new Error(`The tag ${tag} does not fit version ${version}. Change the version first, see CONTRIBUTING.md.`);
}

/** The text about one version in CHANGELOG.md. */
export function notesFor(version, changelog) {
  const [, ...sections] = changelog.replaceAll('\r\n', '\n').split(/^## /m);
  const section = sections.find((s) => s.split('\n', 1)[0].trim() === version);
  const text = section?.slice(section.indexOf('\n')).trim();
  if (!text) throw new Error(`CHANGELOG.md has no text for ${version}.`);
  return text;
}

/** Keys are the ones the updater looks for. The zip is asked for in update.rs. */
export function filesFor(version) {
  return {
    'windows-x86_64-nsis': { from: `bundle/nsis/Kanata Studio_${version}_x64-setup.exe`, about: 'Most people' },
    'windows-x86_64-msi': { from: `bundle/msi/Kanata Studio_${version}_x64_en-US.msi`, about: 'Installing it as an MSI package' },
    'windows-x86_64-portable': { from: `portable/Kanata.Studio_${version}_x64-portable.zip`, about: 'Using it without installing' },
  };
}

/** GitHub replaces spaces, so do it first to know the address. */
export const publishedName = (path) => path.split('/').at(-1).replaceAll(' ', '.');

/** What installed copies read to learn about this version. */
export function manifest(tag, version, notes, signatures) {
  const platforms = Object.fromEntries(
    Object.entries(filesFor(version)).map(([target, { from }]) => [
      target,
      { signature: signatures[target], url: `https://github.com/${REPO}/releases/download/${tag}/${publishedName(from)}` },
    ]),
  );
  platforms['windows-x86_64'] = platforms['windows-x86_64-nsis'];
  return { version, notes, platforms };
}

export function releasePage(version, notes) {
  const rows = Object.values(filesFor(version)).map((f) => `| \`${publishedName(f.from)}\` | ${f.about} |`);
  return `${notes}

### Which file do I need?

| File | For |
| --- | --- |
${rows.join('\n')}

You need 64-bit Windows 10 or 11. Windows SmartScreen may show a warning, because the files have no paid Windows certificate. Choose **More info**, then **Run anyway**. \`latest.json\` is only for updates inside the app.

**If your keys ever act strangely, press Left Ctrl + Space + Esc at the same time** to stop kanata.
`;
}

/**
 * Whether installed copies will accept the file. They only know the public key,
 * so publishing with another one would leave everybody without updates.
 */
export function isSigned(file, signature, publicKey, version) {
  const lines = (text) => Buffer.from(text, 'base64').toString().split(/\r?\n/);
  const key = Buffer.from(lines(publicKey)[1], 'base64');
  const [, main, comment, seal] = lines(signature);
  const sig = Buffer.from(main, 'base64');
  // minisign: 2 bytes for the kind, 8 for the key's number, then the key or signature.
  const ed25519 = createPublicKey({ format: 'jwk', key: { kty: 'OKP', crv: 'Ed25519', x: key.subarray(10).toString('base64url') } });
  const note = comment.replace('trusted comment: ', '');
  return (
    sig.subarray(2, 10).equals(key.subarray(2, 10)) &&
    verify(null, createHash('blake2b512').update(file).digest(), ed25519, sig.subarray(10)) &&
    verify(null, Buffer.concat([sig.subarray(10), Buffer.from(note)]), ed25519, Buffer.from(seal, 'base64')) &&
    note.split('\t').includes(`version:${version}`)
  );
}

function prepare(tag, version, notes, publicKey) {
  const built = join(root, 'target/release');
  const out = join(built, 'publish');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const files = filesFor(version);
  // `tauri build` signs the installers, but does not know about the zip.
  const tauri = join(root, 'node_modules/@tauri-apps/cli/tauri.js');
  execFileSync(process.execPath, [tauri, 'signer', 'sign', '--app-version', version, join(built, files['windows-x86_64-portable'].from)], { stdio: 'ignore' });

  const signatures = {};
  for (const [target, { from }] of Object.entries(files)) {
    const path = join(built, from);
    signatures[target] = readFileSync(`${path}.sig`, 'utf8').trim();
    if (!isSigned(readFileSync(path), signatures[target], publicKey, version)) {
      throw new Error(`${from} is not signed with the key in tauri.conf.json.`);
    }
    copyFileSync(path, join(out, publishedName(from)));
  }
  writeFileSync(join(out, 'latest.json'), JSON.stringify(manifest(tag, version, notes, signatures), null, 2));
  writeFileSync(join(built, 'notes.md'), releasePage(version, notes));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, tag = '', flag] = process.argv.slice(2);
  try {
    const { version, plugins } = JSON.parse(read('src-tauri/tauri.conf.json'));
    const notes = notesFor(version, read('CHANGELOG.md'));
    if (command === 'check') checkTag(tag, version, flag === '--prerelease');
    else if (command === 'prepare') prepare(tag, version, notes, plugins.updater.pubkey);
    else throw new Error('Use "check <tag>" or "prepare <tag>".');
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
