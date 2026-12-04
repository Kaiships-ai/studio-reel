// What stands about a place (node and the browser read it; no imports): a kit world's own scatter by band (DENSE), and the
// pieces a kind of place keeps against its own boards (PLACE_DRESS). Nothing else dresses a place: dressing that belongs to
// none of them fails tools/run/oneline-dress.mjs.
// beat layer: each world's dressing by band (catalog names, or piece:<kind> from dress.js); fore: low things (<= 0.65 m) on the
// camera side, mid: behind the lead's line, back: up to backY (in front of the world's back wall or skyline)
export const DENSE = {
  home: { backY: 4.0, fore: ['misc/books', 'misc/cardboard-box', 'kitchen-home/wicker-basket-2', 'office/houseplant', 'misc/backpack', 'misc/present'],
    mid: ['care-home/lamp-round-floor', 'kitchen-home/chair', 'care-home/armchair', 'office/houseplant', 'care-home/rockingchair', 'misc/cardboard-boxes', 'kitchen-home/tv', 'care-home/night-stand'],
    back: ['office/bookcase-open', 'kitchen-home/kitchen-fridge', 'care-home/lamp-round-floor', 'office/coat-rack-standing'] },
  office: { backY: 5.4, fore: ['misc/cardboard-box', 'office/houseplant', 'misc/briefcase', 'misc/backpack', 'office/printer', 'misc/books'],
    mid: ['office/office-chair', 'office/coat-rack-standing', 'office/whiteboard', 'hospital/wet-floor-sign', 'office/houseplant', 'misc/hand-truck', 'office/desk-chair'],
    back: ['office/bookcase-open', 'supermarket/steel-frame-shelves', 'office/cubicle', 'lab/bio-cabinet'] },
  nature: { backY: 7.0, fore: ['piece:rock', 'piece:flowerbed', 'piece:bush', 'street/flowers'],
    mid: ['piece:bush', 'piece:rock', 'street/bench-2', 'piece:tree', 'misc/backpack', 'piece:pine'],
    back: ['piece:tree', 'piece:pine', 'piece:bush', 'piece:rock'] },
  city: { backY: 6.6, fore: ['street/traffic-cone', 'piece:cone', 'misc/cardboard-box', 'supermarket/fruit-crate'],
    mid: ['street/trashcan-large', 'street/barrier-single', 'street/fire-hydrant', 'street/ad-board', 'piece:bollard', 'street/construction-barrier'],
    back: ['street/dumpster', 'piece:kiosk', 'street/market-stand', 'street/cart', 'piece:crates'] },
  hall: { backY: 6.2, fore: ['misc/briefcase', 'misc/suit-case', 'misc/present', 'misc/books'],
    mid: ['office/houseplant', 'street/bench', 'supermarket/glass-cabinet', 'misc/safe', 'care-home/lamp-round-floor', 'care-home/lounge-chair'],
    back: ['supermarket/counter-straight', 'office/bookcase-open', 'supermarket/glass-cabinet'] },
  ruins: { backY: 7.5, fore: ['piece:rock', 'piece:tyres', 'street/traffic-cone', 'misc/crate', 'misc/cardboard-box'],
    mid: ['street/barrier-single', 'street/construction-barrier', 'piece:barrel', 'misc/cardboard-boxes', 'street/trashcan-large', 'piece:tyres', 'piece:pallet'],
    back: ['street/dumpster', 'street/scaffolding', 'piece:crates', 'piece:barrel'] },
  rooftop: { backY: 5.5, fore: ['misc/crate', 'piece:pot', 'misc/cardboard-box', 'lab/propane-tank'],
    mid: ['kitchen-home/chair', 'piece:acunit', 'office/houseplant', 'street/trashcan-large', 'care-home/lounge-chair', 'piece:pot'],
    back: ['piece:acunit', 'misc/crate', 'piece:crates', 'office/houseplant'] },
};
// a kind of place (any of its words in the set's PLACE.words or the place's what) -> the pieces that stand against its own
// boundary, found in the built set at render time (kit/sets/worlds.js dense `against`): dx from the act's lead centre, inset
// from the boundary to the piece's centre (< 0: just behind it); `over` stands above every head, so only the action keeps it off
export const PLACE_DRESS = [
  { words: ['bullring', 'bull ring', 'plaza de toros'], against: [
    { n: 'piece:bales', dx: -2.7, inset: 0.45, yaw: 2 },     // straw bales at the frame's left edge, away from the action line
    { n: 'piece:water-bucket', dx: 3.3, inset: 0.4, yaw: 0 },      // the water bucket where the crowd pan ends
    { n: 'piece:flag', dx: -0.6, inset: -0.15, yaw: 0, over: true },   // the place tag behind the lead, the cloth above the heads
  ] },
];
const has = (text, w) => new RegExp(`\\b${w}\\b`, 'i').test(text);
/** the PLACE_DRESS row of a place: its set's words or its description name one of the row's words */
export const placeDressOf = (words = [], what = '') => PLACE_DRESS.find(r => r.words.some(w => [...words, what].some(t => has(String(t), w)))) || null;
/** every dressing id that belongs to a place: its kit world's scatter and its PLACE_DRESS pieces */
export function belongsTo({ world = null, words = [], what = '' } = {}) {
  const D = DENSE[world], R = placeDressOf(words, what);
  return new Set([...(D ? [...D.fore, ...D.mid, ...D.back] : []), ...(R ? R.against.map(a => a.n) : [])]);
}
