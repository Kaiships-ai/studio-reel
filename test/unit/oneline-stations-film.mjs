import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { bibleText } from '../../styles/stick-man/tools/run/oneline-stations.mjs';
import { png } from './stick-stations-fixture.mjs';

// a film with three promised props (the Freeze Time order): two the pantry has, one it lacks, a reference for it
export function film(lines) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'oneline-stations-')), refs = path.join(d, 'in-refs');
  fs.mkdirSync(path.join(d, 'review/panels'), { recursive: true }); fs.mkdirSync(refs);
  const plan = { title: 'Freeze Time', lines: lines.map(([id, name]) => ({ id, must_show: [{ kind: 'figure' }, { kind: 'prop', name }] })) };
  const SB = { shots: plan.lines.map((l, i) => { png(path.join(d, `review/panels/p_${i}.png`), 72, 128, 60 + i * 40); return { id: `SH0${i + 1}0`, lines: [l.id], size: 'MS', panels: [`review/panels/p_${i}.png`] }; }) };
  png(path.join(refs, 'pigeon.jpg'), 72, 128, 200);
  // a given bible: the fast tier has no ffmpeg to measure the panels (bibleText is tested on its own above)
  const bible = path.join(d, 'in-WORLD.md'); fs.writeFileSync(bible, bibleText(plan, 'modern', SB.shots.map((s, i) => [s.id, ['#3c3c3c', '#646464', '#8c8c8c'][i] || '#808080'])));
  const LOG = {}, save = () => fs.writeFileSync(path.join(d, 'oneline.json'), JSON.stringify(LOG));
  return { FILM: d, slug: 'freeze-test', plan, SB, LOG, save, refs, bible };
}
