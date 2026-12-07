// src/postcss.ts
import postcss from "postcss";
function parseCss(css) {
  return postcss.parse(css, { map: false });
}
export {
  parseCss
};
