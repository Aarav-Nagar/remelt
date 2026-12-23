// Solid-or-empty designs as short strings, one bit per element.
export function pack(design) {
  const bytes = new Uint8Array(Math.ceil(design.length / 8));
  design.forEach((v, i) => { if (v) bytes[i >> 3] |= 1 << (i & 7); });
  return btoa(String.fromCharCode(...bytes));
}

export function unpack(text, length) {
  const bytes = atob(text);
  return Uint8Array.from({ length }, (_, i) => (bytes.charCodeAt(i >> 3) >> (i & 7)) & 1);
}
