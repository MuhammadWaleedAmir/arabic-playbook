// Reading size settings (saved in this browser). Arabic size and text size are separate.
const KEYS = { ar: "ap-ar-size", ui: "ap-ui-size" };
export const SIZES = {
  ar: [["Small", 0.85], ["Normal", 1], ["Large", 1.2], ["Extra large", 1.4]],
  ui: [["Small", 0.9], ["Normal", 1], ["Large", 1.15], ["Extra large", 1.3]],
};
export function getSize(kind) {
  const v = Number(localStorage.getItem(KEYS[kind]));
  return SIZES[kind].some(([, n]) => n === v) ? v : 1;
}
export function applySizes() {
  const root = document.documentElement;
  root.style.setProperty("--ar-scale", String(getSize("ar")));
  root.style.fontSize = getSize("ui") === 1 ? "" : `${getSize("ui") * 100}%`;
}
export function setSize(kind, value) {
  localStorage.setItem(KEYS[kind], String(value));
  applySizes();
}
