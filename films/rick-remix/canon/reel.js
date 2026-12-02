// rick-remix with ?try=CANON:1 (flag.js first: ES modules run in import order, so canon.js sees it)
import '/films/rick-remix/canon/flag.js';
export { default, CUTS } from '/films/rick-remix/reel.js';
