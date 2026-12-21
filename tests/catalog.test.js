const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(read('catalog.js') + read('art.js') + ';globalThis.X = { CATS, PRODUCTS, KITS, PAIRS, HUES, DRAW, art }', ctx);
const { CATS, PRODUCTS, KITS, PAIRS, HUES, DRAW, art } = ctx.X;

test('every product has complete details', () => {
  for (const p of PRODUCTS) {
    const c = CATS[p.cat];
    assert.equal(p.vals.length, c.specs.length, p.id + ' specifications');
    assert.ok(p.price > 0 && p.price <= p.mrp, p.id + ' price');
    assert.ok(HUES[p.color], p.id + ' colour');
    assert.ok(p.uses.every(u => c.uses[u]), p.id + ' uses');
    assert.ok(p.pros.every(Boolean) && p.cons.every(Boolean), p.id + ' review points');
  }
});
test('every product has three sellers and eight valid reviews', () => {
  for (const p of PRODUCTS) {
    assert.equal(p.sellers.length, 3, p.id); assert.equal(p.reviews.length, 8, p.id);
    assert.ok(p.reviews.every(r => r.stars >= 1 && r.stars <= 5 && r.weeks > 0), p.id);
    const mean = p.reviews.reduce((s, r) => s + r.stars, 0) / 8;
    assert.ok(Math.abs(mean - p.rating) < 0.13, p.id + ' reviews do not match its rating');
  }
});
test('every product draws in all four views', () => {
  for (const p of PRODUCTS) for (const v of [0, 1, 2, 3]) assert.doesNotMatch(art(p, v), /undefined|NaN/, p.id);
});
test('checklists and bundles use real categories', () => {
  for (const k of Object.values(KITS)) for (const c of [...Object.values(k.groups).flat(), ...k.essential]) assert.ok(CATS[c], c);
  for (const [a, l] of Object.entries(PAIRS)) for (const c of [a, ...l]) assert.ok(CATS[c] && DRAW[c], c);
});
