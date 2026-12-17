/**
 * Workaround so pdfkit works inside the bundled Lambda.
 *
 * pdfkit → fontkit → unicode-properties. When it is imported, the Node version
 * of unicode-properties reads its data file "data.trie" from the folder of the
 * code. Amplify bundles all code into one file and does not copy data files, so
 * that read fails ("ENOENT ... data.trie") and the Lambda crashes on start.
 *
 * The same package also ships this data inlined as base64 (for browsers). We
 * bundle that copy and, ONLY while pdfkit/fontkit are being imported, answer a
 * failed read of "data.trie" with it. pdf.ts imports this file first and
 * unicode-data-shim-end.ts right after pdfkit/fontkit, which puts fs back.
 * The real file is still used whenever it exists (e.g. unbundled local runs).
 */
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
// Relative path on purpose: the package's "exports" doesn't list this file.
// @ts-expect-error plain JS file with a default-exported base64 string, no types
import trieBase64 from '../../../node_modules/unicode-properties/data.base64.trie.js';

const originalReadFileSync = fs.readFileSync;

function isTrieFile(path: unknown): boolean {
  const p = path instanceof URL ? path.pathname : typeof path === 'string' ? path : '';
  return /[\\/]data\.trie$/.test(p);
}

(fs as { readFileSync: unknown }).readFileSync = function readFileSyncWithTrie(
  this: unknown,
  path: unknown,
  ...rest: unknown[]
) {
  try {
    return (originalReadFileSync as (...a: unknown[]) => unknown).call(fs, path, ...rest);
  } catch (err) {
    if (isTrieFile(path) && (err as NodeJS.ErrnoException).code === 'ENOENT') {
      return Buffer.from(trieBase64 as string, 'base64');
    }
    throw err;
  }
};
// Bundled code imports { readFileSync } from 'node:fs'; this makes it see the change.
syncBuiltinESMExports();

/** Called by unicode-data-shim-end.ts: puts fs.readFileSync back. */
export function removeUnicodeDataShim() {
  fs.readFileSync = originalReadFileSync;
  syncBuiltinESMExports();
}
