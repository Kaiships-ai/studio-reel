import nodeTest from 'node:test';

export function declareParts(...names) {
  return part => {
    if (!names.includes(part)) throw new Error(`no part "${part}": this file declares ${names.join(', ')}`);
    return (globalThis.TEST_PART ?? 'rest') === part ? nodeTest : () => {};
  };
}
export async function runPart(file, part) {
  globalThis.TEST_PART = part;
  await import(new URL(file, import.meta.url));
}
