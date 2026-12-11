/** Test helper: capture what is written to process.stdout as parsed JSON lines. */
export function captureStdout() {
  const chunks = [];
  const spy = jest.spyOn(process.stdout, 'write').mockImplementation((chunk, ...rest) => {
    chunks.push(String(chunk));
    const cb = rest.find((r) => typeof r === 'function');
    if (cb) cb();
    return true;
  });
  return {
    raw: () => chunks.join(''),
    lines: () => chunks.join('').split('\n').filter(Boolean).map((l) => JSON.parse(l)),
    restore: () => spy.mockRestore(),
  };
}
