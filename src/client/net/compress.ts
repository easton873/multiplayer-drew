// gzip for large messages. A game frame is big JSON that squashes well, which matters because the host
// uploads one to every friend thirty times a second.

import { MAX_HOST_MESSAGE_BYTES } from './protocol';

const THRESHOLD_CHARS = 1024;
const supported = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

async function readAll(stream: ReadableStream<Uint8Array>, limitBytes: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limitBytes) {
      reader.cancel();
      throw new Error('Message too large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** Text -> text (small) or ArrayBuffer (gzipped). Falls back to text if gzip fails. */
export async function encodeFrame(text: string): Promise<string | ArrayBuffer> {
  if (!supported || text.length < THRESHOLD_CHARS) return text;
  try {
    const input = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return (await readAll(input, MAX_HOST_MESSAGE_BYTES)).buffer as ArrayBuffer;
  } catch (e) {
    return text;
  }
}

/** Reverse of encodeFrame. Output size is capped so a hostile host can't send a gzip bomb. */
export async function decodeFrame(data: unknown): Promise<string> {
  if (typeof data === 'string') return data;
  let bytes: Uint8Array | null = null;
  if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
  else if (ArrayBuffer.isView(data)) bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (!bytes || !supported) throw new Error('Unsupported message');
  const output = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new TextDecoder().decode(await readAll(output, MAX_HOST_MESSAGE_BYTES));
}
