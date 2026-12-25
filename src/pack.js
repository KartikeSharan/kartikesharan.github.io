// Reads the compact board files written by tools/board (gzip, int16 hundredths of a millimetre).
const T = { i2: Int16Array, u2: Uint16Array, u4: Uint32Array, u1: Uint8Array, f4: Float32Array };
export async function loadPack(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('missing ' + url);
  let buf = await res.arrayBuffer();
  const b = new Uint8Array(buf);
  if (b[0] === 0x1f && b[1] === 0x8b) {
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = await new Response(s).arrayBuffer();
  }
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const arr = {};
  for (const k in head.arrays) {
    const [o, len, t] = head.arrays[k];
    arr[k] = new T[t](buf, 4 + n + o, len);
  }
  return { meta: head.meta, arr };
}
