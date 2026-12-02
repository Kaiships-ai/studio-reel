// Pantry (P1q, Kai 01/12): what the kit and our films already hold, put into one-line drafts behind two opt-in layers of
// tools/run/oneline.mjs (--layers ...,cast and ...,cast,pantry). Pure data (no three, no fs): oneline-plan.mjs reads it in node.
//   cast    the lead and the people beside it are person()s (kit/film.js) of the Quầy's parts: an outfit per role, a toon hair
//           style Kai ticked (quay/closet.js APPROVED), the s2 face. A role lists its looks best first; oneline-plan.mjs takes
//           the first whose every pair (face, each garment, each clip the person plays, its hair through each clip) the fits
//           table (kit/compat.json) holds usable, and person() checks them again in the page. Only outfit keys the table has
//           clip rows for can move: most of the Quầy's 15 looks (doctor, police, pilot, chef ...) have none yet.
//   pantry  a film's modelled pieces (oneline.mjs --pantry <its asset folder>: H2.1's night skyline, sk_*.glb) as act.backdrop
//           rows behind the outdoor worlds, and its bank counter at the back of the hall. oneline-plan.mjs leaves out a row
//           whose file is not there (film folders are git-ignored).

// a look: { outfit: costume list, girth?, hair: [style, sRGB colour] }
const HAIR = { dark: [0.16, 0.1, 0.07], brown: [0.36, 0.2, 0.1], black: [0.06, 0.05, 0.06], ginger: [0.72, 0.32, 0.12], grey: [0.62, 0.62, 0.64] };
export const ROLES = {
  everyman: [
    { outfit: ['cardigan:forest', 'shirt:office:sky'], girth: 1.35, hair: ['curly', HAIR.dark] },
    { outfit: ['sweater:mustard'], hair: ['side', HAIR.brown] },
    { outfit: ['job:office'], hair: ['side', HAIR.dark] },
  ],
  office: [{ outfit: ['job:office'], hair: ['side', HAIR.dark] }, { outfit: ['shirt:office:sky', 'tie:navy', 'pens'], hair: ['crop', HAIR.black] }],
  medic: [{ outfit: ['scrubs:teal', 'stethoscope', 'nametag', 'pens'], hair: ['crop', HAIR.brown] }, { outfit: ['coat:lab', 'nametag', 'shirt:office'], girth: 1.2, hair: ['side', HAIR.grey] }],
  worker: [{ outfit: ['shirt:work'], girth: 1.35, hair: ['crop', HAIR.ginger] }, { outfit: ['cardigan:slate', 'shirt:work'], girth: 1.12, hair: ['curly', HAIR.black] }],
  neighbour: [{ outfit: ['sweater:coral'], hair: ['woman', HAIR.brown] }, { outfit: ['sweater:navy'], hair: ['girl', HAIR.ginger] }, { outfit: ['shirt:work'], girth: 1.35, hair: ['elder', HAIR.grey] }],
};
// roles layer (P1 A1, Kai 01/12): the jobs a script names, each the Quầy's job look first (kit/cast/sheetcells.js LOOKS, as the
// wardrobe dresses it), then looks that already move. castOf takes the first whose every pair the fits table holds for the clips the
// person plays, so a job look reaches a draft the moment fits.mjs measures it usable, with no code change; a role none of whose looks
// fits falls back to everyman, then neighbour. A crowd kind is the roles its people are dressed from, in turn.
const JOB = (job, hair, girth) => ({ outfit: [`job:${job}`], hair, ...(girth ? { girth } : {}) });
Object.assign(ROLES, {
  doctor: [JOB('doctor', ['elder', HAIR.grey]), ...ROLES.medic.slice().reverse()],
  nurse: [JOB('nurse', ['woman', HAIR.brown]), ROLES.medic[0]],
  police: [JOB('police', ['crop', HAIR.black]), { outfit: ['shirt:office:sky', 'tie:navy', 'pens'], hair: ['crop', HAIR.black] }],
  pilot: [JOB('pilot', ['side', HAIR.dark])],
  builder: [JOB('worker', ['crop', HAIR.ginger]), ...ROLES.worker],
  chef: [JOB('chef', ['curly', HAIR.dark])],
  manager: [JOB('manager', ['side', HAIR.black]), ...ROLES.office],
  student: [JOB('student', ['girl', HAIR.ginger]), JOB('student-blazer', ['crop', HAIR.brown]), { outfit: ['shirt:office:sky', 'tie:crimson', 'cardigan:forest'], hair: ['girl', HAIR.brown] }],
  florist: [JOB('florist', ['woman', HAIR.ginger])],
  friend: [{ outfit: ['dress:coral'], hair: ['woman', HAIR.dark] }, { outfit: ['sweater:sky', 'skirt:plum'], hair: ['girl', HAIR.brown] }, { outfit: ['sweater:navy', 'scarf:mustard'], hair: ['side', HAIR.ginger] }, ...ROLES.neighbour],
});
export const ROLE_ABOUT = { everyman: 'the ordinary lead (cardigan or sweater)', office: 'office worker, shirt and tie', medic: 'medic in scrubs or a lab coat',
  worker: 'worker in a work shirt', neighbour: 'neighbour in a sweater', doctor: 'doctor in a white coat', nurse: 'nurse in scrubs and cap', police: 'police officer, cap and badge',
  pilot: 'airline pilot, cap and jacket', builder: 'builder, hi-vis vest and hard hat', chef: 'chef, white jacket and toque', manager: 'boss in a blazer',
  student: 'student, backpack', florist: 'shopkeeper in an apron', friend: 'a friend or partner in casual clothes' };
export const ROLE_NAMES = Object.keys(ROLE_ABOUT);
export const CROWDS = { street: ['neighbour', 'police', 'friend', 'student', 'office', 'nurse', 'worker', 'chef'],   // round 1: a street holds uniforms and hats too (a silhouette reads at a glance)
  office: ['office', 'manager', 'office', 'friend'], hospital: ['doctor', 'nurse', 'medic', 'nurse'],
  police: ['police', 'police', 'office'],
  uniforms: ['police', 'nurse', 'chef', 'student', 'builder', 'doctor', 'pilot', 'manager'], /* jobs layer (P1q r3): a crowd whose every job reads from its clothes */ kitchen: ['chef', 'florist', 'chef'], school: ['student', 'student', 'friend'], site: ['builder', 'builder', 'worker'], airport: ['pilot', 'office', 'friend', 'neighbour'] };
// the lead's role from the line's words (first match), else everyman; the people beside the lead take these in turn
export const ROLE_WORDS = [['medic', /\b(doctor|nurse|hospital|surgeon|medic)/i], ['office', /\b(office|boss|job|desk|meeting|coworker|work day)/i], ['worker', /\b(builder|construction|factory|plumber|mechanic)/i]];
export const OTHERS = ['neighbour', 'office', 'medic', 'worker'];
export const roleOf = text => ROLE_WORDS.find(([, re]) => re.test(text))?.[0] ?? 'everyman';

// a film's modelled pieces as act.backdrop rows by world. The kit names no film (test/unit/stick-boundary.test.mjs): the asset
// folder comes from oneline.mjs --pantry <dir> (H2.1's: its r5/world/assets, 40 m skyline rows 20-34 m tall with rooftops,
// water tanks, antennas and lit panes, and its City Bank counter). rows(dir, world) are the rows of one world; oneline-plan.mjs
// leaves out a row whose file is not there.
const sk = (name, x, y, tint) => ({ name, at: [x, y, 0], rot: 0, tint });
const NEAR = [0.19, 0.175, 0.185], MID = [0.15, 0.14, 0.155], FAR = [0.11, 0.105, 0.12];   // the source film's own row tints
const NIGHT_SKYLINE = [sk('sk_near_a', -16, 22, NEAR), sk('sk_near_b', 24, 24, NEAR), sk('sk_mid_a', -36, 34, MID), sk('sk_mid_b', 4, 36, MID), sk('sk_mid_a', 44, 38, MID),
  sk('sk_far_a', -20, 50, FAR), sk('sk_far_b', 22, 52, FAR)];
const DAY_SKYLINE = NIGHT_SKYLINE.map(r => ({ ...r, tint: r.tint.map(v => Math.min(1, v * 3.4)) }));   // the same blocks by day: lighter, the air pass fades them
// the bank's counter (6.2 m wide, its customer side to -y) at the back of the hall, a little left of the lead's line (the hall's
// back plane is y 6.2); its room dressing (bank_city_dress) is laid out round the bank's own lobby and would stand on the lead
export const FILM_ROWS = {
  rooftop: NIGHT_SKYLINE, city: NIGHT_SKYLINE, ruins: DAY_SKYLINE,
  hall: [{ name: 'bank_city_counter', at: [-2.2, 3.6, 0], rot: 0, tint: [1, 1, 1] }],
};
// a row: { file (from the repo root, to check it is there), piece (the kit backdrop's name for it: it climbs out of
// assets/backdrop/ to the repo root), at, rot, tint }
export const rows = (dir, world) => (FILM_ROWS[world] || []).map(({ name, ...r }) => ({ file: `${dir}/${name}.glb`, piece: `../../../../${dir}/${name}`, ...r }));
