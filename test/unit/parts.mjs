import nodeTest from 'node:test';

export const inPart = part => ((globalThis.TEST_PART ?? 'rest') === part ? nodeTest : () => {});
export async function runPart(file, part) {
  globalThis.TEST_PART = part;
  await import(new URL(file, import.meta.url));
}
