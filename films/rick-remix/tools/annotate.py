# Writes `used` and `gap` into each shots.json row (b1a brief step 3). Paths are repo-relative; SK = .claude/skills/make-reel-stick-man.
#   .pixi/envs/default/bin/python films/rick-remix/tools/annotate.py [shots.json]
import json, os, sys
FILM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(FILM, 'shots.json')
COMMON = [
    'SK/REEL_DATA.md:180-187 direct shots (cam pos/aim/lens, cut kind, move <= 95 px/f at 720p)',
    'styles/stick-man/kit/acting/director.js:6-21 cut | whip | dissolve | move inside a place',
    'styles/stick-man/engine/play.js:993-998 act windows: a place change dissolves (n f centred on from) or whips',
    'SK/PREPRO.md:62-68 lens kit 24/35/50/85/135 (every shot snapped to the nearest, framing kept: acts.js relens)',
    'SK/REEL_DATA.md:110-128 anim keys (hold, key, expr, look)', 'SK/REEL_DATA.md:130-148 face timing classes',
    'styles/stick-man/kit/film.js:1-16 person() through the fits table (films/rick-remix/cast.js)',
    'styles/stick-man/docs/SETS.md:105-121 a film\'s own set on createKit (films/rick-remix/set.js)',
    'styles/stick-man/kit/templates/worlds.js LOOKS_FILM (light, grade, haze per place)',
    'gates run: tools/gates/cutgate.mjs --mp4 (C1, C2) on rick 0-60 s and on the remix; bible check via shot.mjs (no bible governs)',
]
G = {
    'SH010': ['kit thiếu: topknot cap with a gold pin (kit/cast/hats.js HAT_KINDS has police, pilot, scrub, hard, toque; used extras.js bun at the back)',
              'kit thiếu: robe with a sash (wardrobe dress:<colour> is a dotted dress, no sash layer)',
              'kit thiếu: sculpted gold dragon head and toad statue (built from spheres and cones in set.js)',
              'kit thiếu: ornate throne-hall dressing (rose window, carved columns, patterned curtains): the hall is boxes and cylinders, flat red',
              'làm sai: inventor smaller and further left than rick; his hand never touches the dragon (no hand target on a film prop)'],
    'SH020': ['kit thiếu: sculpted dragon head (ours is a gold ellipsoid with a cone snout: SSIM limited by shape)',
              'kit thiếu: brazier fire with flames under the CU (only glow spheres)', 'làm sai: the dragon is seen from the front-left, rick sees it in profile'],
    'SH030': ['kit thiếu: guard armour and red-plumed cap (used shirt:work:silver, skirt:red, cap:police)',
              'kit thiếu: emperor\'s flat bead crown (used toon hair crop, no hat)', 'làm sai: lid fills less of the frame; throne figures smaller'],
    'SH040': ['kit thiếu: speed lines on the 141-149 zoom (no overlay kind draws speed lines)', 'kit thiếu: sweat drop that holds through the push (face mark only)',
              'làm sai: the push lands on a closer MCU than rick'],
    'SH050': ['làm sai: guards cut at the frame edge, rick shows both whole', 'kit thiếu: lean-on-each-other laugh (no two-person contact pose; hand keys only)',
              'kit thiếu: throne back pattern (flat red slab)'],
    'SH060': ['kit thiếu: 8 sculpted gold dragons + frogs (code-built)', 'kit thiếu: long hall depth with torches and banners (shorter hall, flat columns)',
              'làm sai: the dolly runs slower than rick (measured 1.2 vs 6.2 px/f)'],
    'SH070': ['kit thiếu: crowd army of figures (instanced boxes with helmets stand in)', 'kit thiếu: painted city and mountain backdrop (boxes and cones)',
              'làm sai: crane up reads as a pull back; rick 6.2 px/f, ours 0.7'],
    'SH080': ['kit thiếu: frog statue with a gold ball (code-built)', 'làm sai: no guard far right in green'],
    'SH090': ['kit thiếu: reflection in a wine bowl (no mirror or reflective liquid prop; the shot opens on a face CU instead)',
              'kit thiếu: a usable cup: handprops.js BUILD has cup, but the fits table has no hand|cup row (kit/README.md: untested stops a film), so person({ prop: cup }) refuses it'],
    'SH100': ['kit thiếu: banquet props (roast, goblets) and a bench a figure falls off (no fall-off-seat clip; hand keys lean back)',
              'kit thiếu: posture sit on a film bench without a seat-height match (figures float or sink a little)'],
    'SH110': ['kit thiếu: emperor crown (see SH030)', 'làm sai: throne and curtains fill more of the frame than rick'],
    'SH120': ['kit thiếu: the jar rolling on a wagon through the gate (no rolling prop kind; jar left out)',
              'kit thiếu: a throw-out action (inventor shoved by guards): no shove clip', 'kit thiếu: market stall props with goods (boxes and spheres)'],
    'SH130': ['kit thiếu: walk on a slope (feet follow flat ground; figure stands on a tilted slab)', 'kit thiếu: rope from the hand to the cart',
              'làm sai: the pull is a key slide; kit/compat.json holds Move_Walk_Fwd_Loop in a dress as accepted (clip|adult/g1/dress), unused'],
    'SH140': ['kit thiếu: campfire with flames, a cooking pot over it (glow spheres)', 'kit thiếu: painted pink castle on a hill (boxes)',
              'làm sai: sit posture on the ground reads as a stand'],
    'SH150': ['kit thiếu: Z sleep marks + waking take timing on a seated figure', 'kit thiếu: moonlit night look preset (night() in acts.js lifts city look)',
              'làm sai: the count of dropped balls is not shown'],
    'SH160': ['kit thiếu: a run in a dress: clip|adult/g1/dress|Move_Run_Fwd_Loop is blocked in kit/compat.json (slide on keys)', 'kit thiếu: lit night city seen through the bars (dark boxes)',
              'làm sai: the face never fills the bars'],
    'SH170': ['kit thiếu: guard armour (see SH030)', 'kit thiếu: high-angle battlement set (built from boxes)',
              'làm sai: near guard falls below the frame; rick has him big at lower right'],
    'SH180': ['kit thiếu: a usable lantern: handprops.js BUILD has lantern, but hand|lantern|adult|hand is blocked in kit/compat.json', 'kit thiếu: wet street glints (no puddle/reflection material in the kit)',
              'làm sai: rick is brighter blue (luma -51)'],
    'SH190': ['kit thiếu: smoke rising over the distant palace in the same shot (smoke only in SH200)', 'làm sai: inventor not turning toward the city on screen'],
    'SH200': ['kit thiếu: building collapse effect (no collapse fx: physfx has fall/explosion, not a structure collapse)',
              'kit thiếu: soft smoke column (physfx smoke draws inked balls that read as balloons)', 'kit thiếu: birds flying (flock exists but not used here)'],
    'SH210': ['kit thiếu: a mechanism kit (pendulum, levers, ring tracks): built in set.js', 'làm sai: no rod nudge on screen'],
    'SH220': ['kit thiếu: dragon jaw that snaps open and a ball that drops into the frog (no keyed jaw; static)',
              'kit thiếu: sculpted dragon (see SH020)'],
    'SH230': ['kit thiếu: rock slide down a mountain far away (no landslide fx)', 'kit thiếu: painted mountain (a 7-sided cone)'],
}
SHOT_USED = {
    'SH200': ['styles/stick-man/kit/fx/physfx.js:385 smoke (column) via make + fire beat'],
    'SH210': ['styles/stick-man/kit/fx/make.js:7 ao_anim (pendulum swings by frame)'],
    'SH020': ['acts.js: inventor keyed off screen 23-91 (rick cheats him out of the insert and the reverse)'],
}
CONFLICT = {   # films/rick-remix/conflicts/*.json, each reading rendered on the shot's range and scored by score.py
    'SH020': {'C1': {'cut (A: keep the 1 s insert)': 0.440, 'nocut (B: no insert, longer take)': 0.363, 'winner': 'cut'},
              'C2': {'85 mm (A kit, AP-04)': 0.457, '50 mm (kit snap)': 0.440, '40 mm (C oneline CU)': 0.432, 'winner': '85 mm'}},
    'SH050': {'C3': {'whip (A cut grammar)': 0.281, 'fly (B one glide, 30 f)': 0.239, 'cut_error_f': {'whip': 0, 'fly': 5}, 'winner': 'whip'}},
    'SH210': {'C5': {'moving long take (B)': 0.524, 'static hold (A violated)': 0.527, 'cam px/f rick 5.5': {'move': 4.8, 'static': 0.0}, 'winner': 'moving (SSIM tie within 0.003; camera speed decides)'}},
}
d = json.load(open(p))
for r in d['shots']:
    r['used'] = COMMON + SHOT_USED.get(r['id'], [])
    r['gap'] = G.get(r['id'], [])
    if r['id'] in CONFLICT: r['conflicts'] = CONFLICT[r['id']]
json.dump(d, open(p, 'w'), indent=1)
print('annotated', len(d['shots']))
