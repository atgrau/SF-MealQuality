// Builds MealQuality.esm (localized Small Master) and its string tables from
// the installed game: copies the few records it needs out of Starfield.esm,
// patches them, and takes the texts from the game's own translations.
// Usage: node build.js <Starfield Data folder> <output folder>
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [dataDir, outDir] = process.argv.slice(2);
const NAME = 'MealQuality';

// ---- Settings ------------------------------------------------------------
const TIERS = {
  1: { minutes: 15 },
  2: { minutes: 30 },
  3: { minutes: 60 },
};
// Status names by tier, on the status effects screen.
const FOOD_NAMES = {
  en: ['Fed', 'Well Fed', 'Very Well Fed'],
  es: ['Alimentado', 'Bien alimentado', 'Muy bien alimentado'],
  de: ['Gesättigt', 'Gut gesättigt', 'Sehr gut gesättigt'],
  fr: ['Nourri', 'Bien nourri', 'Très bien nourri'],
  it: ['Nutrito', 'Ben nutrito', 'Molto ben nutrito'],
  pl: ['Najedzony', 'Dobrze najedzony', 'Bardzo dobrze najedzony'],
  ptbr: ['Alimentado', 'Bem alimentado', 'Muito bem alimentado'],
  ja: ['適度な食事', '良い食事', '最高の食事'],
  zhhans: ['饱足', '十分饱足', '非常饱足'],
};
const DRINK_NAMES = {
  en: ['Hydrated', 'Well Hydrated', 'Very Well Hydrated'],
  es: ['Hidratado', 'Bien hidratado', 'Muy bien hidratado'],
  de: ['Hydriert', 'Gut hydriert', 'Sehr gut hydriert'],
  fr: ['Hydraté', 'Bien hydraté', 'Très bien hydraté'],
  it: ['Idratato', 'Ben idratato', 'Molto ben idratato'],
  pl: ['Nawodniony', 'Dobrze nawodniony', 'Bardzo dobrze nawodniony'],
  ptbr: ['Hidratado', 'Bem hidratado', 'Muito bem hidratado'],
  ja: ['水分補給', '十分な水分補給', '万全な水分補給'],
  zhhans: ['水分充足', '水分很充足', '水分非常充足'],
};
// ---- Records in Starfield.esm --------------------------------------------
const DURATION = { 0x313264: 1, 0x31324b: 2, 0x2ee14c: 3 };
const DESCRIPTION = { 0x2ee495: 1, 0x2ee494: 2, 0x2ee48f: 3, 0x2ee4b2: 1, 0x2ee49a: 2, 0x2ee498: 3 };
// Effect on the items -> [is food, tier]
const CONSUME = {
  0x313282: [true, 1], 0x313269: [true, 2], 0x31328d: [true, 3],
  0x2ee936: [false, 1], 0x2ee837: [false, 2], 0x31325f: [false, 3],
};
// Hidden effect lasting as long as the status -> is food
const TIMER = { 0x2ee5c4: true, 0x2ee5bd: true, 0x2ee5ef: true, 0x2ee992: false, 0x2ee995: false, 0x2ee994: false };
const FOOD_POTION = { 1: 0x313281, 2: 0x2ee09e, 3: 0x313266 };
const DRINK_POTION = { 1: 0x2ee98f, 2: 0x2ee801, 3: 0x2ee09c };
const FOOD_TIMER = { 1: 0x2ee5c4, 2: 0x2ee5bd, 3: 0x2ee5ef };
const DRINK_TIMER = { 1: 0x2ee992, 2: 0x2ee995, 3: 0x2ee994 };
const DURATION_OF = { 1: 0x313264, 2: 0x31324b, 3: 0x2ee14c };
const HEALTH = 0x2edfe1, HEALTH_LINE = 0x2efd75; // the bonus, and its visible text
const FLAG_CONSTANT = 0x40; // record flag of a GLOB
const QUEST = 0x01000800; // first own record: file index 1
const wanted = new Set([DURATION, DESCRIPTION, CONSUME, TIMER].flatMap(o => Object.keys(o).map(Number))
  .concat(Object.values(FOOD_POTION), Object.values(DRINK_POTION)));
const GROUPS = ['GLOB', 'MGEF', 'ALCH', 'QUST'];

const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
const sub = (type, data) => { const h = Buffer.alloc(6); h.write(type, 'latin1'); h.writeUInt16LE(data.length, 4); return Buffer.concat([h, data]); };
const die = m => { console.error('ERROR: ' + m); process.exit(1); };

// Script attachments (VMAD). Properties: { name: FormID }, { name: [FormIDs] } or { name: boolean }
const str = s => { const b = Buffer.alloc(2 + s.length); b.writeUInt16LE(s.length); b.write(s, 2, 'latin1'); return b; };
const u16 = v => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
const vmad = (script, props) => Buffer.concat([u16(6), u16(2), u16(1), str(script), Buffer.from([0]), u16(Object.keys(props).length),
  ...Object.entries(props).flatMap(([name, v]) => typeof v === 'boolean'
    ? [str(name), Buffer.from([5, 1, v ? 1 : 0])]
    : Array.isArray(v)
      ? [str(name), Buffer.from([11, 1]), u32(v.length), ...v.flatMap(id => [u16(0), u16(0xffff), u32(id)])]
      : [str(name), Buffer.from([1, 1]), u16(0), u16(0xffff), u32(v)])]);

function readRecords(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size;
  const read = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
  const found = new Map();
  let pos = 24 + read(0, 24).readUInt32LE(4);
  while (pos < size) {
    const h = read(pos, 24), len = h.readUInt32LE(4), type = h.toString('latin1', 8, 12);
    if (GROUPS.includes(type)) {
      const b = read(pos + 24, len - 24);
      for (let o = 0; o < b.length;) {
        const n = b.readUInt32LE(o + 4), id = b.readUInt32LE(o + 12);
        if (wanted.has(id)) {
          const header = Buffer.from(b.subarray(o, o + 24));
          let d = b.subarray(o + 24, o + 24 + n);
          const flags = header.readUInt32LE(8);
          if (flags & 0x40000) { d = zlib.inflateSync(d.subarray(4)); header.writeUInt32LE((flags & ~0x40000) >>> 0, 8); }
          const fields = [];
          for (let q = 0; q < d.length;) { const l = d.readUInt16LE(q + 4); fields.push([d.toString('latin1', q, q + 4), Buffer.from(d.subarray(q + 6, q + 6 + l))]); q += 6 + l; }
          found.set(id, { type, header, fields });
        }
        o += 24 + n;
      }
    }
    pos += len;
  }
  fs.closeSync(fd);
  return found;
}

function readStrings(ba2) {
  const b = fs.readFileSync(ba2), ver = b.readUInt32LE(4), count = b.readUInt32LE(12);
  let name = Number(b.readBigUInt64LE(16)), o = ver === 2 ? 32 : ver === 3 ? 36 : 24;
  const langs = {};
  for (let i = 0; i < count; i++, o += 36) {
    const l = b.readUInt16LE(name), file = b.toString('latin1', name + 2, name + 2 + l); name += 2 + l;
    const m = file.match(/starfield_(\w+)\.strings$/i); if (!m) continue;
    const off = Number(b.readBigUInt64LE(o + 16)), packed = b.readUInt32LE(o + 24), full = b.readUInt32LE(o + 28);
    let d = b.subarray(off, off + (packed || full)); if (packed) d = zlib.inflateSync(d);
    const n = d.readUInt32LE(0), map = new Map();
    for (let k = 0; k < n; k++) map.set(d.readUInt32LE(8 + k * 8), 8 + n * 8 + d.readUInt32LE(12 + k * 8));
    langs[m[1]] = id => { const s = map.get(id); return s === undefined ? undefined : d.toString('utf8', s, d.indexOf(0, s)); };
  }
  return langs;
}

const records = readRecords(path.join(dataDir, 'Starfield.esm'));
for (const id of wanted) if (!records.has(id)) die('record not found: ' + id.toString(16));
const langs = readStrings(path.join(dataDir, 'Starfield - Localization.ba2'));
if (Object.keys(langs).length !== 9) die('expected 9 languages, found ' + Object.keys(langs));

const tables = Object.fromEntries(Object.keys(langs).map(l => [l, []]));
let nextString = 1;
function addString(oldId, edit) {
  const id = nextString++;
  for (const l in langs) {
    const text = langs[l](oldId);
    if (text === undefined) die(`string ${oldId.toString(16)} missing in ${l}`);
    tables[l].push([id, edit ? edit(text, l) : text]);
  }
  return u32(id);
}

const field = (r, type) => r.fields.find(f => f[0] === type);
const tierOf = (map, id) => Number(Object.keys(map).find(t => map[t] === id));
// Only the Tier 1 food potion shows its health bonus: copy that line.
const tier1 = records.get(FOOD_POTION[1]).fields, lineStart = tier1.findIndex(f => f[0] === 'EFID' && f[1].readUInt32LE(0) === HEALTH_LINE);
const healthLine = tier1.slice(lineStart, tier1.findIndex((f, i) => i > lineStart && f[0] === 'MUID') + 1);
if (lineStart < 0 || healthLine.filter(f => f[0] === 'ZNAM').length !== 1) die('health line not found');

for (const [id, r] of records) {
  const tier = DESCRIPTION[id], foodTier = tierOf(FOOD_POTION, id), drinkTier = tierOf(DRINK_POTION, id);
  if (CONSUME[id]) {
    const [food, t] = CONSUME[id];
    field(r, 'VMAD')[1] = vmad('MealQualityConsume', { Manager: QUEST, StatusPotion: (food ? FOOD_POTION : DRINK_POTION)[t], Duration: DURATION_OF[t], TimerEffect: (food ? FOOD_TIMER : DRINK_TIMER)[t], IsFood: food });
  }
  if (id in TIMER) {
    if (field(r, 'VMAD')) die('unexpected script on ' + id.toString(16));
    r.fields.splice(1, 0, ['VMAD', vmad('MealQualityTimer', { Manager: QUEST, IsFood: TIMER[id] })]);
  }
  if (foodTier > 1) {
    const line = healthLine.map(([type, d]) => [type, type === 'ZNAM' ? u32(DURATION_OF[foodTier]) : type === 'MUID' ? u32(0x20) : Buffer.from(d)]);
    r.fields.splice(r.fields.findIndex(f => f[0] === 'EFID'), 0, ...line);
  }
  // The game marks the durations as constant: the script could not change them.
  if (DURATION[id]) r.header.writeUInt32LE((r.header.readUInt32LE(8) & ~FLAG_CONSTANT) >>> 0, 8);
  let effect = 0, healthFixed = 0;
  for (const f of r.fields) {
    const [type, data] = f;
    if (type === 'FLTV') data.writeFloatLE(TIERS[DURATION[id]].minutes * 60);
    if (type === 'EFID') effect = data.readUInt32LE(0);
    // The Tier 1 food potion used the Tier 2 duration for its health bonus.
    if (foodTier === 1 && type === 'ZNAM' && effect === HEALTH) { data.writeUInt32LE(DURATION_OF[1]); healthFixed++; }
    const isString = type === 'FULL' || type === 'DESC' || (type === 'DNAM' && r.type === 'MGEF');
    if (isString && data.readUInt32LE(0)) {
      const names = type === 'FULL' && (foodTier ? FOOD_NAMES : drinkTier ? DRINK_NAMES : null);
      f[1] = addString(data.readUInt32LE(0), names ? (t, l) => names[l][(foodTier || drinkTier) - 1] : tier && type === 'DNAM' ? (t, l) => {
        if ((t.match(/30/g) || []).length !== 1) die(`unexpected text in ${l}: ${t}`);
        return t.replace('30', TIERS[tier].minutes);
      } : null);
    }
  }
  if (foodTier === 1 && healthFixed !== 1) die('Health duration not found in the Tier 1 food potion');
}

// The quest that keeps track of the status (starts with the game).
const questHeader = Buffer.alloc(24); questHeader.write('QUST', 'latin1'); questHeader.writeUInt32LE(QUEST, 12); questHeader.writeUInt16LE(0x246, 20);
records.set(QUEST, { type: 'QUST', header: questHeader, fields: [
  ['EDID', Buffer.from('MealQualityQuest\0', 'latin1')],
  // Script, then: fragment version 3, no fragments, no fragment script, no alias scripts
  ['VMAD', Buffer.concat([vmad('MealQualityQuest', { FoodEffects: Object.values(FOOD_TIMER), DrinkEffects: Object.values(DRINK_TIMER) }), Buffer.from([3, 0, 0, 0, 0, 0, 0])])],
  ['DNAM', Buffer.from('110000000000000000000000', 'hex')], // start game enabled
  ['NEXT', Buffer.alloc(0)], ['ANAM', u32(0)],
] });

const groups = GROUPS.map(type => {
  const body = Buffer.concat([...records.values()].filter(r => r.type === type).map(r => {
    const d = Buffer.concat(r.fields.map(f => sub(...f))); r.header.writeUInt32LE(d.length, 4); return Buffer.concat([r.header, d]);
  }));
  const h = Buffer.alloc(24); h.write('GRUP', 'latin1'); h.writeUInt32LE(24 + body.length, 4); h.write(type, 8, 'latin1');
  return Buffer.concat([h, body]);
});
const hedr = Buffer.alloc(12); hedr.writeFloatLE(0.96, 0); hedr.writeUInt32LE(records.size + GROUPS.length, 4); hedr.writeUInt32LE(0x801, 8);
const z = s => Buffer.from(s + '\0', 'latin1');
const head = Buffer.concat([sub('HEDR', hedr), sub('CNAM', z('Artioner')),
  sub('SNAM', z('Food and drink keep you fed or hydrated for longer the better their quality.')),
  sub('MAST', z('Starfield.esm')), sub('BNAM', z('Main')), sub('INCC', u32(0))]);
const tes4 = Buffer.alloc(24); tes4.write('TES4', 'latin1'); tes4.writeUInt32LE(head.length, 4);
tes4.writeUInt32LE(0x181, 8); tes4.writeUInt16LE(0x246, 20); // master + localized + small
fs.mkdirSync(path.join(outDir, 'staging', 'Strings'), { recursive: true });
fs.writeFileSync(path.join(outDir, NAME + '.esm'), Buffer.concat([tes4, head, ...groups]));

for (const l in tables) {
  const dir = [], texts = []; let off = 0;
  for (const [id, t] of tables[l]) { const b = Buffer.from(t + '\0', 'utf8'); dir.push(u32(id), u32(off)); texts.push(b); off += b.length; }
  const base = path.join(outDir, 'staging', 'Strings', `${NAME}_${l}`);
  fs.writeFileSync(base + '.STRINGS', Buffer.concat([u32(tables[l].length), u32(off), ...dir, ...texts]));
  fs.writeFileSync(base + '.DLSTRINGS', Buffer.alloc(8)); fs.writeFileSync(base + '.ILSTRINGS', Buffer.alloc(8));
  console.log(l + ': ' + tables[l].map(t => t[1]).filter(t => /\b(15|30|60)|15|60/.test(t) && !t.startsWith('PEO_')).join(' | '));
}
console.log(`${NAME}.esm: ${records.size} records`);
