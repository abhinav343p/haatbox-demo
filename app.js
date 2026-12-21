// Storefront: state, search, pages. The assistant lives in assistant.js.
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem('haat-' + k) || '{}') }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('haat-' + k, JSON.stringify(v)); } catch {} };
const S = load('shop', { cart: [], wish: ['airfryer-2','headphones-3'], cmp: [], recent: [], bundles: [], coupon: false, orders: [], tickets: [], pin: '560001',
  profile: { name: 'Demo Shopper', email: 'shopper@example.com' },
  addr: [{ id: 1, tag: 'Home', text: '14 Sample Street, Indiranagar, Bengaluru', pin: '560038' }, { id: 2, tag: 'Office', text: '3rd Floor, Example Towers, MG Road, Bengaluru', pin: '560001' }], addrSel: 1,
  pays: [{ id: 1, name: 'Sample card ending 0000' }, { id: 2, name: 'Sample UPI: shopper@demo' }] });
const keep = () => { save('shop', S); chrome(); };
let query = '', filters = {}, view = 0, toastT;
const toast = t => { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').textContent = '', 3200); };
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- search ----------
const norm = s => ' ' + s.toLowerCase().replace(/[^a-z0-9. ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const stem = w => w.length > 3 ? w.replace(/(ches|shes|xes)$/, m => m.slice(0, -2)).replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : w;
const near = (a, b) => { if (a === b) return true; if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } } return e + (a.length - i) + (b.length - j) <= 1; };
const SYN = Object.values(CATS).flatMap(c => [...c.syn, c.name.toLowerCase()].map(s => [norm(s).trim().split(' ').map(stem), c.id])).sort((a, b) => b[0].length - a[0].length || b[0].join('').length - a[0].join('').length);
function findCats(text) {
  let w = norm(text).trim().split(' ').map(stem); const out = [];
  for (const [syn, id] of SYN) for (let i = 0; i + syn.length <= w.length; i++) if (syn.every((s, j) => near(w[i + j], s))) { if (!out.some(o => o.id === id)) out.push({ id, i }); w = w.map((x, k) => k >= i && k < i + syn.length ? '\u0000' : x); }
  return out.sort((a, b) => a.i - b.i).map(o => o.id);
}
function parseBudget(t, loose) {
  t = t.toLowerCase().replace(/,/g, ''); const N = '(?:₹|rs\\.?|inr)?\\s*(\\d+(?:\\.\\d+)?)\\s*(k\\b|thousand|lakhs?)?';
  const m = t.match(new RegExp('(?:₹|rs\\.?|inr)?\\s*\\d+k?\\s*(?:-|to)\\s*' + N)) && /₹|rs|inr|budget|between|\d{3}/.test(t) ? t.match(new RegExp('\\d+k?\\s*(?:-|to)\\s*' + N)) : t.match(new RegExp('(?:under|below|within|up ?to|less than|max(?:imum)?|budget(?: is| of)?|around|about)\\s*' + N)) || t.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)?/) || t.match(/()(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)?\s*budget/)?.slice(1) || (loose && t.match(new RegExp(N)));
  if (!m) return null; const v = +m[1] * (/^k|thou/.test(m[2] || '') ? 1e3 : /lakh/.test(m[2] || '') ? 1e5 : 1); return v >= 100 ? v : null;
}
const hay = Object.fromEntries(PRODUCTS.map(p => [p.id, norm([p.name, p.color, CATS[p.cat].name, CATS[p.cat].syn.join(' '), CATS[p.cat].dept, p.vals.join(' ')].join(' ')).trim().split(' ').map(stem)]));
const STOP = new Set('a an the for with and or of in to under below within upto up less than rs inr me show i want need buy looking best good cheap around about please find some'.split(' '));
function search(q) {
  const max = parseBudget(q), cats = findCats(q); let t = q.toLowerCase().replace(/(under|below|within|up ?to|less than|around|about)?\s*(₹|rs\.?|inr)?\s*\d[\d,]{2,}k?/g, ' ');
  const w = norm(t).trim().split(' ').filter(x => x && !STOP.has(x)).map(stem);
  let list = PRODUCTS.map(p => ({ p, n: w.filter(x => hay[p.id].some(y => near(x, y) || (x.length > 2 && y.startsWith(x)))).length + (cats.includes(p.cat) ? 3 : 0) }));
  if (cats.length) list = list.filter(x => cats.includes(x.p.cat)); else if (w.length) { const top = Math.max(...list.map(x => x.n)); list = list.filter(x => x.n && x.n === top); }
  return list.filter(x => !max || x.p.price <= max).sort((a, b) => b.n - a.n || b.p.rating - a.p.rating).map(x => x.p);
}

// ---------- cart ----------
function add(id, seller = 0, quiet) { const c = S.cart.find(x => x.id === id && x.seller === seller); c ? c.qty++ : S.cart.push({ id, seller, qty: 1 }); keep(); if (!quiet) toast(byId[id].name + ' added to cart'); window.onAdded?.(id); }
function totals() {
  const sum = S.cart.reduce((s, c) => s + byId[c.id].sellers[c.seller].price * c.qty, 0), mrp = S.cart.reduce((s, c) => s + byId[c.id].mrp * c.qty, 0);
  const has = id => S.cart.find(c => c.id === id), bun = S.bundles.filter(b => b.every(has)).reduce((s, b) => s + b.reduce((t, id) => t + byId[id].price, 0) * .05, 0);
  const cou = S.coupon && sum >= 999 ? Math.min(150, sum * .1) : 0, ship = sum && sum < 499 ? 49 : 0;
  return { sum, mrp, bun, cou, ship, total: sum - bun - cou + ship };
}
const bill = () => { const t = totals(); return `<div class="box stack"><h3>Price details</h3><table><tr><td>MRP<td>${inr(t.mrp)}<tr><td>Seller discount<td class="good">- ${inr(t.mrp - t.sum)}${t.bun ? `<tr><td>Bundle saving (5%)<td class="good">- ${inr(t.bun)}` : ''}${t.cou ? `<tr><td>Coupon WELCOME10<td class="good">- ${inr(t.cou)}` : ''}<tr><td>Delivery<td>${t.ship ? inr(t.ship) : 'Free'}<tr><td><b>Total</b><td><b>${inr(t.total)}</b></table>`; };

// ---------- pieces ----------
const HEART = '<svg viewBox="0 0 24 24" stroke-width="2"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/></svg>';
const price = p => `<span class="row" style="gap:7px"><span class="pr">${inr(p.price)}</span><span class="was">${inr(p.mrp)}</span><span class="good">${p.off}% off</span></span>`;
const star = p => `<span class="star">${p.rating.toFixed(1)} ★</span> <span class="mute">(${p.count.toLocaleString('en-IN')})</span>`;
const card = (p, c) => `<article class="card"><a href="#p-${p.id}">${art(p)}<span class="nm">${p.name}</span></a><button class="heart ${S.wish.includes(p.id) ? 'on' : ''}" data-a="wish" data-id="${p.id}" aria-label="${S.wish.includes(p.id) ? 'Remove from' : 'Save to'} wishlist: ${p.name}">${HEART}</button><div>${star(p)}</div>${price(p)}<span class="mute">${p.vals[0]}, ${p.color.toLowerCase()}</span>${c ? `<label class="chk"><input type="checkbox" data-c="cmp" data-id="${p.id}" ${S.cmp.includes(p.id) ? 'checked' : ''}>Compare</label>` : ''}</article>`;
const rail = (t, l) => l.length ? `<section class="sec"><div class="row sp"><h2>${t}</h2></div><div class="rail" tabindex="0" aria-label="${t}">${l.map(p => card(p)).join('')}</div></section>` : '';
function cmpTable(ps) {
  const same = ps.every(p => p.cat === ps[0].cat), c = CATS[ps[0].cat], R = (n, fn) => `<tr><th scope="row">${n}</th>${ps.map(p => `<td>${fn(p)}</td>`).join('')}</tr>`;
  return `<div class="scroll"><table class="cmp">${R('Product', p => `<a href="#p-${p.id}">${art(p)}${p.name}</a>`)}${R('Price', p => `<b>${inr(p.price)}</b>`)}${R('Rating', p => p.rating.toFixed(1) + ' ★')}${R('Colour', p => p.color)}${same ? c.specs.map((s, i) => R(s, p => p.vals[i])).join('') : R('Key specs', p => p.vals.join(', '))}${R('Buyers like', p => cap(p.pros[0]))}${R('Watch out for', p => cap(p.cons[0]))}</table></div>`;
}
function chrome() {
  const n = S.cart.reduce((s, c) => s + c.qty, 0), I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
  $('#nav').innerHTML = `<a href="#account">${I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>')}Account</a><a href="#wishlist">${I('<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>')}Wishlist</a><a href="#cart">${I('<path d="M3 4h3l3 11h9l3-8H7"/><path d="M10 20h.1M17 20h.1" stroke-width="3"/>')}Cart${n ? `<b>${n}</b>` : ''}</a>`;
  const t = $('#tray'); t.hidden = !S.cmp.length || location.hash === '#compare'; t.innerHTML = `${S.cmp.length} to compare <button class="btn p" data-a="go" data-h="compare" ${S.cmp.length < 2 ? 'disabled' : ''}>Compare</button><button class="lk" data-a="clrcmp">Clear</button>`;
}

// ---------- pages ----------
const DEPTS = [...new Set(Object.values(CATS).map(c => c.dept))];
const dealers = PRODUCTS.slice().sort((a, b) => b.off - a.off);
const pageHome = () => `<section class="hero"><div class="wrap"><div><h1>Need help with your shopping needs? Sahay, your AI-powered shopping assistant is here</h1><p>Tell the assistant what you need. It asks a few questions, compares the options and keeps your checklist.</p><div class="row"><button class="btn" data-a="open">Start shopping with Sahay</button></div></div><div class="shelf">${['toaster-3','phone-1','shoes-2','headphones-3','kurta-2','laptop-1','lamp-2','backpack-2'].map(i => `<a href="#p-${i}" aria-label="${byId[i].name}">${art(byId[i])}</a>`).join('')}</div></div></section><div class="wrap">
<section class="sec" style="margin-top:8px"><div class="row"><h2>Shop by category</h2></div><div class="tiles">${['phone','laptop','headphones','tv','fridge','washer','mixer','cooker','dinnerset','chair','mattress','lamp','shoes','kurta','backpack','mat','watch','gasstove'].map(c => `<a href="#c-${c}">${art(PRODUCTS.find(p => p.cat === c))}${CATS[c].name}</a>`).join('')}</div></section>
${rail('Biggest discounts', dealers.slice(0, 10))}${rail('Top rated in kitchen', PRODUCTS.filter(p => ['Kitchen','Cookware'].includes(CATS[p.cat].dept)).sort((a, b) => b.rating - a.rating).slice(0, 10))}${rail('Popular electronics', PRODUCTS.filter(p => CATS[p.cat].dept === 'Electronics').sort((a, b) => b.count - a.count).slice(0, 10))}${rail('Recently viewed', S.recent.map(i => byId[i]).filter(Boolean))}</div>`;
function pageList(title, base) {
  const F = filters, uniq = k => [...new Set(base.map(p => p[k]))].sort();
  let l = base.filter(p => (!F.max || p.price <= F.max) && (!F.rate || p.rating >= F.rate) && (!F.off || p.off >= F.off) && (!F.brand?.length || F.brand.includes(p.brand)) && (!F.color?.length || F.color.includes(p.color)));
  const by = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, rate: (a, b) => b.rating - a.rating, off: (a, b) => b.off - a.off }[F.sort]; if (by) l = l.slice().sort(by);
  const box = (k, v, t, on) => `<label><input type="checkbox" data-c="f" data-k="${k}" data-v="${v}" ${on ? 'checked' : ''}>${t}</label>`, multi = k => uniq(k).map(v => box(k, v, v, F[k]?.includes(v))).join('');
  const caps = [1000, 2500, 5000, 10000, 25000].filter(v => base.some(p => p.price <= v) && base.some(p => p.price > v));
  const fil = `<div class="fil">${caps.length ? `<fieldset><legend>Price</legend>${caps.map(v => box('max', v, 'Up to ' + inr(v), F.max === v)).join('')}</fieldset>` : ''}<fieldset><legend>Customer rating</legend>${box('rate', 4.5, '4.5 ★ and up', F.rate === 4.5)}${box('rate', 4.2, '4.2 ★ and up', F.rate === 4.2)}</fieldset><fieldset><legend>Discount</legend>${box('off', 40, '40% or more', F.off === 40)}</fieldset><fieldset><legend>Brand</legend>${multi('brand')}</fieldset><fieldset><legend>Colour</legend>${multi('color')}</fieldset></div>`;
  const wide = innerWidth > 800;
  return `<div class="wrap"><div class="row sp" style="margin-bottom:16px"><div><h1>${title}</h1><span class="mute">${l.length} of ${base.length} products</span></div>${base.length ? `<label class="row">Sort by <select id="sort" data-c="sort">${[['','Relevance'],['low','Price: low to high'],['high','Price: high to low'],['rate','Customer rating'],['off','Discount']].map(([v, t]) => `<option value="${v}" ${F.sort === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</div>
${base.length ? `<div class="res">${wide ? fil : `<details ${F.open ? 'open' : ''} id="fdet"><summary>Filters</summary>${fil}</details>`}<div>${l.length ? `<div class="grid">${l.map(p => card(p, 1)).join('')}</div>` : '<p>No products match these filters.</p><button class="lk" data-a="clrf">Clear filters</button>'}</div></div>` : `<div class="box stack" style="max-width:560px"><p>Nothing in the demo catalogue matches that. Try a product type such as toaster, laptop or running shoes, or describe what you need to the assistant.</p><button class="btn p" data-a="flow" data-t="${esc(query)}">Ask the assistant</button></div>`}</div>`;
}
function pageProduct(p) {
  const c = CATS[p.cat], sel = filters.seller || 0, s = p.sellers[sel], sim = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price));
  const pair = (PAIRS[p.cat] || Object.values(KITS).flatMap(k => Object.values(k.groups)).find(g => g.includes(p.cat))?.filter(x => x !== p.cat).slice(0, 2) || []).map(x => PRODUCTS.filter(y => y.cat === x).sort((a, b) => b.rating / Math.sqrt(b.price) - a.rating / Math.sqrt(a.price))[0]);
  const bun = [p, ...pair], bt = bun.reduce((t, x) => t + x.price, 0), d = new Date(Date.now() + s.days * 864e5).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), rs = filters.rs ? p.reviews.filter(r => r.stars === filters.rs) : p.reviews;
  return `<div class="wrap"><p class="mute" style="margin-bottom:12px"><a href="#home">Home</a> / ${c.dept} / <a href="#c-${p.cat}">${c.name}</a></p><div class="pdp"><div class="gal">${art(p, view)}<div class="th">${['Front','In use','Close-up','Size'].map((t, i) => `<button data-a="view" data-i="${i}" class="${i === view ? 'on' : ''}" aria-label="${t} view">${art(p, i)}</button>`).join('')}</div></div>
<div class="stack"><h1>${p.name}</h1><div>${star(p)} <span class="mute">ratings</span></div><div class="row"><span style="font-size:32px;font-weight:700">${inr(s.price)}</span><span class="was">MRP ${inr(p.mrp)}</span><span class="good">${Math.round((1 - s.price / p.mrp) * 100)}% off</span></div>
<div class="row"><button class="btn p" data-a="add" data-id="${p.id}" data-s="${sel}">Add to cart</button><button class="btn" data-a="buy" data-id="${p.id}" data-s="${sel}">Buy now</button><button class="btn" data-a="wish" data-id="${p.id}">${S.wish.includes(p.id) ? 'Saved to wishlist' : 'Save to wishlist'}</button></div>
<button class="lk" data-a="askp" data-id="${p.id}">Ask the assistant about this product</button>
<div class="box"><h3>Offers</h3><ul class="off"><li>Use code WELCOME10 in the cart: 10% off orders over ₹999, up to ₹150</li>${pair.length ? '<li>Save 5% when you buy the bundle below</li>' : ''}<li>Free delivery on orders over ₹499</li></ul></div>
<div><b>Delivery</b> <form id="pinf" class="row"><input id="pin" class="fld" style="width:120px" inputmode="numeric" maxlength="6" value="${esc(S.pin)}" aria-label="Pincode"><button class="btn">Check</button><span class="good">By ${d}</span></form></div>
<div><h3>Choose a seller</h3>${p.sellers.map((x, i) => `<label class="row sp" style="border-bottom:1px solid var(--line);padding:9px 0"><span class="row"><input type="radio" name="seller" data-c="seller" value="${i}" ${i === sel ? 'checked' : ''} style="width:20px;height:20px;accent-color:#0b7a7e"><span>${x.name}<br><span class="mute">${x.rating} ★ seller, delivers in ${x.days} day${x.days > 1 ? 's' : ''}</span></span></span><b>${inr(x.price)}</b></label>`).join('')}</div></div></div>
<section class="sec"><h2>Specifications</h2><table style="max-width:820px"><tr><td class="mute">Colour<td>${p.color}${c.specs.map((x, i) => `<tr><td class="mute" style="width:34%">${x}<td><b>${p.vals[i]}</b>${x === 'Special' ? '' : `<br><span class="mute">${c.explain[i]}</span>`}`).join('')}</table></section>
${pair.length ? `<section class="sec"><h2 style="margin-bottom:12px">Frequently bought together</h2><div class="bun">${bun.map(x => `<a href="#p-${x.id}" aria-label="${x.name}">${art(x)}</a>`).join('<b>+</b>')}<div><div><span class="pr">${inr(bt * .95)}</span> <span class="was">${inr(bt)}</span></div><p class="mute">${bun.map(x => x.name).join(', ')}</p><button class="btn p" data-a="bundle" data-ids="${bun.map(x => x.id)}">Add all ${bun.length} to cart</button></div></div></section>` : ''}
<section class="sec"><h2 style="margin-bottom:12px">Compare with similar products</h2>${cmpTable([p, ...sim.slice(0, 2)])}</section>
<section class="sec"><h2 style="margin-bottom:12px">Ratings and reviews</h2><div class="revs"><div><p style="font-size:44px;font-weight:700;line-height:1">${p.rating.toFixed(1)} ★</p><p class="mute">Stars in the ${p.reviews.length} sample reviews</p>${[5,4,3,2,1].map(n => { const k = p.reviews.filter(r => r.stars === n).length; return `<div class="bar"><span>${n} ★</span><i style="--w:${k / p.reviews.length * 100}%"></i><span>${k}</span></div>`; }).join('')}<div class="row"><label>Show <select data-c="rs" id="rs"><option value="0">All stars</option>${[5,4,3,2,1].map(n => `<option ${filters.rs === n ? 'selected' : ''} value="${n}">${n} star</option>`).join('')}</select></label></div><button class="lk" data-a="sum" data-id="${p.id}">Summarise with the assistant</button></div><div>${rs.length ? rs.map(r => `<div class="rev"><span class="star">${r.stars} ★</span> <b>${r.title}</b><p>${r.text}</p><span class="mute">${r.name}, ${r.city}</span></div>`).join('') : '<p>No reviews with this rating.</p>'}</div></div></section>
${rail('Related products', [...sim, ...PRODUCTS.filter(x => x.cat !== p.cat && CATS[x.cat].dept === c.dept)].slice(0, 10))}</div>`;
}
const lines = () => S.cart.map((c, i) => { const p = byId[c.id], s = p.sellers[c.seller]; return `<div class="line"><a href="#p-${p.id}">${art(p)}</a><div><b>${p.name}</b><br><span class="mute">Sold by ${s.name}, ${p.color.toLowerCase()}</span><div class="qty"><button data-a="qty" data-i="${i}" data-d="-1" aria-label="Remove one">-</button><span>${c.qty}</span><button data-a="qty" data-i="${i}" data-d="1" aria-label="Add one">+</button><button class="lk" style="width:auto;border:0;font-size:15px;margin-left:8px" data-a="later" data-i="${i}">Move to wishlist</button></div></div><b>${inr(s.price * c.qty)}</b></div>`; }).join('');
const pageCart = () => `<div class="wrap"><h1 style="margin-bottom:12px">Your cart</h1>${S.cart.length ? `<div class="two"><div>${lines()}</div><div>${bill()}<label class="chk" style="font-size:16px"><input type="checkbox" data-c="coupon" ${S.coupon ? 'checked' : ''}>Apply WELCOME10 (orders over ₹999)</label><button class="btn p" style="width:100%" data-a="go" data-h="checkout">Continue to checkout</button></div></div></div>` : '<p>Your cart is empty.</p><p style="margin-top:14px"><button class="btn p" data-a="open">Ask the assistant for ideas</button></p>'}</div>`;
const pageCheckout = () => !S.cart.length ? pageCart() : `<div class="wrap"><h1 style="margin-bottom:12px">Checkout</h1><div class="two"><div class="stack"><h2>Deliver to</h2>${S.addr.map(a => `<label class="box row"><input type="radio" name="addr" data-c="addr" value="${a.id}" ${a.id === S.addrSel ? 'checked' : ''} style="width:20px;height:20px"><span><b>${esc(a.tag)}</b><br>${esc(a.text)} ${esc(a.pin)}</span></label>`).join('')}<a href="#account-addresses">Manage addresses</a><h2>Payment</h2><p>Payments are switched off in this demo. Finishing creates a sample order, and nothing is charged or shipped.</p></div><div>${bill()}<button class="btn p" style="width:100%;margin-top:12px" data-a="order">Finish demo order</button></div></div></div></div>`;
const ACC = { profile: 'Profile', orders: 'Orders', addresses: 'Saved addresses', payments: 'Payment methods', tickets: 'Support requests' };
function pageAccount(t) {
  const B = {
    profile: () => `<form class="form" id="prof"><label>Name<input class="fld" id="pname" value="${esc(S.profile.name)}"></label><label>Email<input class="fld" id="pmail" type="email" value="${esc(S.profile.email)}"></label><p class="mute">Saved in this browser only.</p><button class="btn p">Save profile</button></form>`,
    orders: () => S.orders.length ? S.orders.map(x => `<div class="box" style="margin-bottom:12px"><div class="row sp"><b>Order ${x.no}</b><span class="good">Demo order placed</span></div><p>${x.items.map(i => byId[i.id].name + ' x ' + i.qty).join(', ')}</p><p class="mute">${x.date}, ${inr(x.total)}</p><button class="lk" data-a="help" data-n="${x.no}">Get help with this order</button></div>`).join('') : '<p>No orders yet. Finish a demo checkout to see one here.</p>',
    addresses: () => S.addr.map(a => `<div class="row sp" style="border-bottom:1px solid var(--line);padding:10px 0"><span><b>${esc(a.tag)}</b><br>${esc(a.text)} ${esc(a.pin)}</span><button class="lk" data-a="deladdr" data-id="${a.id}">Remove</button></div>`).join('') + `<h2 style="margin:20px 0 10px">Add an address</h2><form class="form" id="addrf"><label>Label<input class="fld" id="atag" required placeholder="Parents' home"></label><label>Address<input class="fld" id="atext" required></label><label>Pincode<input class="fld" id="apin" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6"></label><p class="mute">Use a made-up address. It stays in this browser.</p><button class="btn p">Save address</button></form>`,
    payments: () => `<p>These are samples. The demo never asks for card, bank or UPI details.</p>` + S.pays.map(a => `<div class="row sp" style="border-bottom:1px solid var(--line);padding:10px 0"><b>${esc(a.name)}</b><button class="lk" data-a="delpay" data-id="${a.id}">Remove</button></div>`).join('') + `<button class="btn" style="margin-top:14px" data-a="addpay">Add a sample method</button>`,
    tickets: () => S.tickets.length ? S.tickets.map(x => `<div class="box" style="margin-bottom:10px"><b>${esc(x.topic)}</b><p>${esc(x.text)}</p><span class="mute">Request ${x.no}, open</span></div>`).join('') : '<p>No requests yet.</p><a href="#support">Contact support</a>' };
  return `<div class="wrap"><h1 style="margin-bottom:16px">Hello, ${esc(S.profile.name)}</h1><div class="acc"><nav aria-label="Account sections">${Object.entries(ACC).map(([k, v]) => `<a href="#account-${k}" class="${k === t ? 'on' : ''}">${v}</a>`).join('')}<a href="#wishlist">Wishlist</a></nav><section><h2 style="margin-bottom:12px">${ACC[t]}</h2>${B[t]()}</section></div></div>`;
}
const pageSupport = () => `<div class="wrap"><h1 style="margin-bottom:16px">Customer support</h1><div class="two"><div>${[['Where is my order?','Open Account, then Orders. Demo orders are never shipped, so their status stays at "placed".'],['How do returns work?','A live store would show the return window for each seller here. Nothing can be returned in the demo.'],['Why can I not pay?','Payments are deliberately switched off. Checkout ends with a sample order.'],['Can I change the delivery address?','Yes. Pick another address at checkout, or add one under Account, Saved addresses.'],['Is my information shared?','Your cart, addresses and chat history are saved in this browser. When live AI is on, messages you type to the assistant are sent to Claude to write a reply.']].map(([a, b]) => `<details><summary>${a}</summary><p>${b}</p></details>`).join('')}</div><form class="form box" id="tick"><h2>Raise a request</h2><label>Topic<select id="ttopic"><option>Order or delivery</option><option>Return or refund</option><option>Product question</option><option>Account</option></select></label><label>What happened?<textarea class="fld" id="ttext" rows="4" required>${esc(filters.help ? 'About order ' + filters.help + ': ' : '')}</textarea></label><button class="btn p">Submit request</button><p class="mute">Saved in this browser. No one receives it.</p></form></div></div>`;

let last;
function route() {
  let h = location.hash.slice(1) || 'home', keepY = h === last; const m = $('#main'), y = scrollY, open = $('#fdet')?.open;
  if (!keepY) { const help = filters.help; filters = h === 'support' && help ? { help } : {}; view = 0; } filters.open = open;
  if (!h.startsWith('s-')) $('#q').value = '';
  const P = byId[h.slice(2)], C = CATS[h.slice(2)], t = h.split('-')[1];
  if (h[0] === 'p' && h[1] === '-' && P) { if (!keepY) { S.recent = [P.id, ...S.recent.filter(x => x !== P.id)].slice(0, 8); save('shop', S); } m.innerHTML = pageProduct(P); }
  else if (h.startsWith('c-') && C) m.innerHTML = pageList(C.name, PRODUCTS.filter(p => p.cat === C.id));
  else if (h.startsWith('d-')) { const d = DEPTS.find(x => slug(x) === h.slice(2)) || DEPTS[0]; m.innerHTML = pageList(d, PRODUCTS.filter(p => CATS[p.cat].dept === d)); }
  else if (h.startsWith('s-')) { if (slug(query) !== h.slice(2)) query = h.slice(2).replace(/-/g, ' '); $('#q').value = query; m.innerHTML = pageList('Results for "' + esc(query) + '"', search(query)); }
  else if (h === 'cart') m.innerHTML = pageCart(); else if (h === 'checkout') m.innerHTML = pageCheckout();
  else if (h === 'wishlist') m.innerHTML = `<div class="wrap"><h1 style="margin-bottom:16px">Wishlist</h1>${S.wish.length ? `<div class="grid">${S.wish.map(i => card(byId[i], 1)).join('')}</div>` : '<p>Nothing saved yet. Tap the heart on any product.</p>'}</div>`;
  else if (h === 'compare') m.innerHTML = `<div class="wrap"><h1 style="margin-bottom:16px">Compare products</h1>${S.cmp.length > 1 ? cmpTable(S.cmp.map(i => byId[i])) : '<p>Tick Compare on two or more products first.</p>'}</div>`;
  else if (h.startsWith('account')) m.innerHTML = pageAccount(ACC[t] ? t : 'profile'); else if (h === 'support') m.innerHTML = pageSupport(); else m.innerHTML = pageHome();
  last = h; chrome(); $('#sug').hidden = true; scrollTo(0, keepY ? y : 0);
}
function runSearch(q) { q = q.trim(); if (!q) return; query = q; go('s-' + (slug(q) || 'all')); }

// ---------- voice ----------
let dict = null, voiceOn = null; window.claude?.use?.('dictation').then(d => dict = d).catch(() => {});
function voice(btn, input, done) {
  if (voiceOn) { voiceOn(); return; }
  const base = input.placeholder, end = () => { btn.classList.remove('live'); input.placeholder = base; voiceOn = null; }, fail = () => { end(); toast('Voice input is not available in this browser. Please type instead.'); };
  btn.classList.add('live'); input.placeholder = 'Listening...'; let text = '', closed = false; const finish = () => { if (closed) return; closed = true; end(); if (text.trim()) { input.value = text.trim(); done(text.trim()); } };
  if (dict) {
    const offs = [dict.onPartial(e => input.value = (text + ' ' + e.text).trim()), dict.onFinal(e => { text += ' ' + e.text; input.value = text.trim(); setTimeout(() => dict.stop(), 900); }), dict.onState(e => { if (e.state === 'idle') { offs.forEach(f => typeof f === 'function' && f()); finish(); } })];
    voiceOn = () => dict.stop(); dict.start().catch(() => { offs.forEach(f => typeof f === 'function' && f()); closed = true; fail(); }); return;
  }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return fail();
  const rec = new R(); rec.lang = 'en-IN'; rec.interimResults = true; rec.onresult = e => { text = [...e.results].map(x => x[0].transcript).join(' '); input.value = text; }; rec.onerror = () => { if (!closed) { closed = true; fail(); } }; rec.onend = finish; voiceOn = () => rec.stop(); try { rec.start(); } catch { fail(); }
}

// ---------- events ----------
const ACT = {
  go: d => go(d.h), view: d => { view = +d.i; route(); }, add: d => add(d.id, +d.s || 0), buy: d => { add(d.id, +d.s || 0); go('cart'); },
  wish: d => { S.wish = S.wish.includes(d.id) ? S.wish.filter(x => x !== d.id) : [d.id, ...S.wish]; keep(); route(); },
  clrcmp: () => { S.cmp = []; keep(); route(); }, clrf: () => { filters = {}; route(); },
  bundle: d => { const ids = d.ids.split(','); ids.forEach(i => add(i, 0, 1)); if (!S.bundles.some(b => b.join() === d.ids)) S.bundles.push(ids); keep(); toast('Bundle added with 5% off'); },
  qty: d => { const c = S.cart[d.i]; c.qty += +d.d; if (!c.qty) S.cart.splice(d.i, 1); keep(); route(); }, later: d => { const c = S.cart.splice(d.i, 1)[0]; if (!S.wish.includes(c.id)) S.wish.unshift(c.id); keep(); route(); },
  order: () => { const no = 'HB' + (1001 + S.orders.length); S.orders.unshift({ no, date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), items: S.cart, total: totals().total }); S.cart = []; S.bundles = []; S.coupon = false; keep(); go('account-orders'); toast('Demo order ' + no + ' created. Nothing was charged.'); },
  deladdr: d => { S.addr = S.addr.filter(a => a.id !== +d.id); keep(); route(); }, delpay: d => { S.pays = S.pays.filter(a => a.id !== +d.id); keep(); route(); }, addpay: () => { S.pays.push({ id: Date.now(), name: 'Sample wallet ' + (S.pays.length + 1) }); keep(); route(); },
  help: d => { filters.help = d.n; go('support'); }, sug: d => { $('#q').value = d.q; runSearch(d.q); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a]?.(b.dataset); if (!e.target.closest('#sform')) $('#sug').hidden = true; });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.c === 'cmp') { if (t.checked && S.cmp.length >= 4) { t.checked = false; return toast('You can compare up to 4 products.'); } S.cmp = t.checked ? [...S.cmp, d.id] : S.cmp.filter(x => x !== d.id); keep(); }
  if (d.c === 'f') { const v = isNaN(d.v) ? d.v : +d.v; if (['brand','color'].includes(d.k)) { const a = filters[d.k] || []; filters[d.k] = t.checked ? [...a, v] : a.filter(x => x !== v); } else filters[d.k] = t.checked ? v : 0; route(); }
  if (d.c === 'sort') { filters.sort = t.value; route(); } if (d.c === 'rs') { filters.rs = +t.value; route(); } if (d.c === 'seller') { filters.seller = +t.value; route(); }
  if (d.c === 'coupon') { S.coupon = t.checked; keep(); route(); } if (d.c === 'addr') { S.addrSel = +t.value; keep(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const v = i => $(i).value.trim(), id = e.target.id;
  if (id === 'sform') { runSearch(v('#q')); $('#q').blur(); } if (id === 'pinf') { if (!/^\d{6}$/.test(v('#pin'))) return toast('Enter a 6-digit pincode.'); S.pin = v('#pin'); keep(); toast('Sample delivery date shown for ' + S.pin); }
  if (id === 'prof') { S.profile = { name: v('#pname') || 'Demo Shopper', email: v('#pmail') }; keep(); route(); toast('Profile saved'); }
  if (id === 'addrf') { S.addr.push({ id: Date.now(), tag: v('#atag'), text: v('#atext'), pin: v('#apin') }); keep(); route(); toast('Address saved'); }
  if (id === 'tick') { S.tickets.unshift({ no: 'R' + (101 + S.tickets.length), topic: v('#ttopic'), text: v('#ttext') }); keep(); go('account-tickets'); }
});
$('#q').addEventListener('input', () => { const q = $('#q').value.trim(), s = $('#sug'); if (q.length < 2) return s.hidden = true; const n = q.toLowerCase(), cs = Object.values(CATS).filter(c => [...c.syn, c.name.toLowerCase()].some(x => x.startsWith(n) || x.includes(' ' + n))).slice(0, 4), ps = search(q).slice(0, 4); s.innerHTML = cs.map(c => `<button type="button" data-a="sug" data-q="${c.syn[0]}">${art(PRODUCTS.find(p => p.cat === c.id))}<span>${c.syn[0]} <span class="mute">in ${c.dept}</span></span></button>`).join('') + ps.map(p => `<button type="button" data-a="go" data-h="p-${p.id}">${art(p)}<span>${p.name}</span></button>`).join(''); s.hidden = !s.innerHTML; });
$('#mic').addEventListener('click', () => voice($('#mic'), $('#q'), runSearch));
$('#cats').innerHTML = DEPTS.map(d => `<a href="#d-${slug(d)}">${d}</a>`).join('') + '<a href="#support">Support</a>';
addEventListener('hashchange', route); route();
