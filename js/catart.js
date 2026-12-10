// The cat friend's art: two transparent PNG layers cut from the user's reference picture (icons/cat/).
// Only the files and the numbers live here, so the art can be swapped without touching js/cat.js.
//
//   base: the cat without the waving paw (both layers are the same size, 534 x 557)
//   paw:  the waving paw, turning around its pivot (in image pixels; the joint where the paw meets the body)
//   peek: how the cat sits at the right edge of the screen
//         width  the picture width on screen (px)
//         show   how much of the picture shows past the edge (0 to 1, from its left side)
//         tilt   lean toward the page (degrees)
//         cut    the part of the picture height that shows (the rest fades out under the shoulder)
//         top    the picture's offset inside the clip box (px); lift: the clip box's offset from the header top (px)
export const ART = {
  base: { src: "icons/cat/cat-base.png", w: 534, h: 557 },
  paw: { src: "icons/cat/cat-paw.png", pivot: [192.8, 380], range: [-5, 13] },   // safe turn range in degrees
  peek: { width: 190, show: 0.8, tilt: -16, cut: 0.86, top: 2, lift: -40 },
};

// <div class="cat-art"><img base><img paw></div>; the paw layer covers the same box as the base
export function catArt() {
  const { base, paw } = ART;
  const art = document.createElement("div");
  art.className = "cat-art";
  art.style.aspectRatio = `${base.w} / ${base.h}`;
  const img = (src, cls) => Object.assign(document.createElement("img"), { src, alt: "", className: cls, draggable: false, decoding: "async" });
  const b = img(base.src, "cat-base");
  const p = img(paw.src, "cat-paw");
  p.style.transformOrigin = `${((paw.pivot[0] / base.w) * 100).toFixed(2)}% ${((paw.pivot[1] / base.h) * 100).toFixed(2)}%`;
  art.append(b, p);
  const ready = Promise.all([b, p].map((i) => i.decode().then(() => true, () => false))).then((ok) => ok.every(Boolean));
  return { el: art, base: b, paw: p, ready };
}
