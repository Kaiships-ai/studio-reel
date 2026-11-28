// What a Look implies beyond its parts' own params: the makeStick spec it builds from, and which hair a figure writes the
// vertices of (a wardrobe hat tucks the hair under it, kit/cast/hats.js tuckHair; a neck-bound length is skinned to the neck
// each pose, cast.js skinToNeck), so its shape cannot be the cache's shared one.
export const hatWorn = look => [].concat(look.body.costume ?? []).some(it => /^(cap|hat):/.test(String(it)));
export const writesHair = (look, P, p) => hatWorn(look) || !!P.neckBound?.(p);
export const stickSpec = (look, hair) => ({ ...(look.name !== undefined && { name: look.name }), ...look.body, hair });
