// Lecture minimale d'une tuile vectorielle Mapbox (MVT, protobuf) : seulement les points d'une couche,
// avec leurs attributs. Sert à lire les points d'intérêt OpenStreetMap des tuiles OpenFreeMap (déjà
// utilisées par la carte, donc en cache) sans dépendance.
//
// readPoints(buffer, layer, x, y, z) -> [{ lat, lon, props }]

function reader(buf) {
  const b = new Uint8Array(buf);
  let pos = 0;
  const varint = () => {
    let v = 0; let mul = 1; let byte;
    do { byte = b[pos++]; v += (byte & 0x7f) * mul; mul *= 128; } while (byte & 0x80 && pos < b.length);
    return v;
  };
  return {
    get pos() { return pos; }, set pos(p) { pos = p; }, len: b.length, varint,
    bytes() { const n = varint(); const s = b.subarray(pos, pos + n); pos += n; return s; },
    skip(wire) {
      if (wire === 0) varint();
      else if (wire === 1) pos += 8;
      else if (wire === 2) pos += varint();
      else if (wire === 5) pos += 4;
      else throw new Error(`MVT : type ${wire} inconnu`);
    },
    f32() { const v = new DataView(b.buffer, b.byteOffset + pos, 4).getFloat32(0, true); pos += 4; return v; },
    f64() { const v = new DataView(b.buffer, b.byteOffset + pos, 8).getFloat64(0, true); pos += 8; return v; },
  };
}

const utf8 = new TextDecoder();

function parse(bytes, onField) {
  const r = reader(bytes);
  while (r.pos < r.len) {
    const tag = r.varint();
    if (!onField(tag >> 3, tag & 7, r)) r.skip(tag & 7);
  }
}

function packed(bytes) {
  const r = reader(bytes); const out = [];
  while (r.pos < r.len) out.push(r.varint());
  return out;
}

function value(bytes) {
  let v = null;
  parse(bytes, (f, w, r) => {
    if (f === 1 && w === 2) { v = utf8.decode(r.bytes()); return true; }
    if (f === 2 && w === 5) { v = r.f32(); return true; }
    if (f === 3 && w === 1) { v = r.f64(); return true; }
    if ((f === 4 || f === 5) && w === 0) { v = r.varint(); return true; }
    if (f === 6 && w === 0) { const n = r.varint(); v = n % 2 ? -(n + 1) / 2 : n / 2; return true; }
    if (f === 7 && w === 0) { v = !!r.varint(); return true; }
    return false;
  });
  return v;
}

export function readPoints(buf, layerName, x, y, z) {
  const out = [];
  parse(buf, (f, w, r) => {
    if (f !== 3 || w !== 2) return false;
    const layer = r.bytes();
    let name = ''; const keys = []; const values = []; const feats = []; let extent = 4096;
    parse(layer, (lf, lw, lr) => {
      if (lf === 1 && lw === 2) { name = utf8.decode(lr.bytes()); return true; }
      if (lf === 2 && lw === 2) { feats.push(lr.bytes()); return true; }
      if (lf === 3 && lw === 2) { keys.push(utf8.decode(lr.bytes())); return true; }
      if (lf === 4 && lw === 2) { values.push(value(lr.bytes())); return true; }
      if (lf === 5 && lw === 0) { extent = lr.varint(); return true; }
      return false;
    });
    if (name !== layerName) return true;
    const n = 2 ** z;
    for (const fb of feats) {
      let tags = []; let type = 0; let geom = [];
      parse(fb, (ff, fw, fr) => {
        if (ff === 2 && fw === 2) { tags = packed(fr.bytes()); return true; }
        if (ff === 3 && fw === 0) { type = fr.varint(); return true; }
        if (ff === 4 && fw === 2) { geom = packed(fr.bytes()); return true; }
        return false;
      });
      if (type !== 1 || geom.length < 3) continue; // points seulement
      const zz = (v) => (v >> 1) ^ -(v & 1);
      const gx = zz(geom[1]); const gy = zz(geom[2]);
      const props = {};
      for (let k = 0; k + 1 < tags.length; k += 2) props[keys[tags[k]]] = values[tags[k + 1]];
      const lon = (x + gx / extent) / n * 360 - 180;
      const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + gy / extent) / n))) * 180 / Math.PI;
      out.push({ lat, lon, props });
    }
    return true;
  });
  return out;
}
