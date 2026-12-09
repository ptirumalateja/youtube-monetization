// node make_font.cjs -> inter-black.typeface.json (glyphs for SORY) from the system Inter Display Black
const opentype = require(process.env.OPENTYPE || 'opentype.js'), fs = require('fs');
const b = fs.readFileSync('/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'); const f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const scale = 1000 / f.unitsPerEm, out = { glyphs: {}, familyName: 'InterDisplayBlack', ascender: f.ascender * scale, descender: f.descender * scale,
  underlinePosition: 0, underlineThickness: 0, boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 }, resolution: 1000, original_font_information: {} };
for (const ch of 'SORY') {
  const g = f.charToGlyph(ch), r = v => Math.round(v * scale);
  const o = g.path.commands.map(c => c.type === 'M' ? `m ${r(c.x)} ${r(c.y)}` : c.type === 'L' ? `l ${r(c.x)} ${r(c.y)}` :
    c.type === 'Q' ? `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)}` : c.type === 'C' ? `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)}` : '').join(' ');
  out.glyphs[ch] = { ha: r(g.advanceWidth), x_min: r(g.xMin || 0), x_max: r(g.xMax || 0), o };
}
fs.writeFileSync(__dirname + '/inter-black.typeface.json', JSON.stringify(out));
console.log('ok', Object.keys(out.glyphs));
