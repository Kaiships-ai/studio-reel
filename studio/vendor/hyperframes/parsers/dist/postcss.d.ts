import { Root } from 'postcss';

declare function parseCss(css: string): Root;

export { parseCss };
