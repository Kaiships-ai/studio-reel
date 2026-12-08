const ADDERS = ["to", "from", "fromTo", "set"];
let written = 0;
/** Numbers every child a timeline adds with `to`, `from`, `fromTo` and `set` by when the film wrote it. */
export function stampAuthoredOrder(gsap) {
    const core = gsap?.core;
    const proto = core?.Timeline?.prototype;
    if (!proto || proto._hfStamped)
        return;
    proto._hfStamped = true;
    for (const name of ADDERS) {
        const add = proto[name];
        proto[name] = function (...args) {
            const result = add.apply(this, args);
            if (this._recent && this._recent._hfAuthored === undefined)
                this._recent._hfAuthored = ++written;
            return result;
        };
    }
}
/** When the film wrote the child of `owner` holding `tween`; undefined for a film built before the runtime loaded. */
export function authoredOrderOf(tween, owner) {
    let order;
    for (let node = tween; node && node !== owner; node = node.parent) {
        order = node._hfAuthored ?? order;
    }
    return order;
}
