const split = s => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_:/]+/g, ' ').trim();
export function human(code) {
  const raw = String(code ?? ''), extra = /^PANTRY_X(\d+)W(\d+)$/.exec(raw);
  if (extra) return `Extra ${extra[1]}.${extra[2]}`;
  const t = split(raw.replace(/^(Gest|React)_/, '').replace(/^[a-z]+\//, '')).toLowerCase().replace(/ (loop|once)$/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export const mmss = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
