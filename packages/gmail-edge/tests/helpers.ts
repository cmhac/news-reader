/** Test helpers: tiny pictures and fake HTTP answers. */

export function png(width: number, height: number): Uint8Array {
  const out = new Uint8Array(33);
  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(out.buffer).setUint32(16, width);
  new DataView(out.buffer).setUint32(20, height);
  return out;
}

export function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

export function answer(
  status: number,
  body: Uint8Array[] | null = [],
  headers: Record<string, string> = {},
): Response {
  return new Response(body === null ? null : streamOf(body), { status, headers });
}

/** A fake response whose body refuses to be cancelled, to prove a failed cancel is ignored. */
export function stubborn(
  status: number,
  chunks: Uint8Array[],
  headers: Record<string, string> = {},
): Response {
  let i = 0;
  const reader = {
    read: () =>
      Promise.resolve(
        i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined },
      ),
    cancel: () => Promise.reject(new Error('cannot cancel')),
  };
  const body = {
    getReader: () => reader,
    cancel: () => Promise.reject(new Error('cannot cancel')),
  };
  return { status, headers: new Headers(headers), body } as unknown as Response;
}

export function waitForAbort(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
}
