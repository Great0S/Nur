import test from "node:test";
import assert from "node:assert/strict";
import {
  IMAGE_VIEWPORT,
  buildPageHitboxes,
  hitboxStylePercent,
} from "../src/lib/mushafHitboxes.js";

test("buildPageHitboxes reproduces all 12 verified Page 2 rectangles pixel-for-pixel", () => {
  const payload = {
    2: {
      "2_1": [283, 324],
      "2_2": [284, 352],
      "2_3": [231, 380],
      "2_4": [138, 405],
      "2_5": [191, 457],
    },
  };

  const rects = buildPageHitboxes(2, payload).map((r) => ({
    id: r.id,
    ayah: r.ayah,
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
  }));

  assert.deepEqual(rects, [
    { id: "2_1__hilite_1", ayah: 1, top: 270, left: 80, width: 296, height: 20 },
    { id: "2_1__hilite_2", ayah: 1, top: 314, left: 278, width: 98, height: 20 },
    { id: "2_1__hilite_3", ayah: 1, top: 290, left: 80, width: 296, height: 24 },
    { id: "2_2__hilite_1", ayah: 2, top: 314, left: 80, width: 198, height: 20 },
    { id: "2_2__hilite_2", ayah: 2, top: 342, left: 279, width: 97, height: 20 },
    { id: "2_3__hilite_1", ayah: 3, top: 342, left: 80, width: 199, height: 20 },
    { id: "2_3__hilite_2", ayah: 3, top: 370, left: 226, width: 150, height: 20 },
    { id: "2_4__hilite_1", ayah: 4, top: 370, left: 80, width: 146, height: 20 },
    { id: "2_4__hilite_2", ayah: 4, top: 395, left: 133, width: 243, height: 20 },
    { id: "2_5__hilite_1", ayah: 5, top: 395, left: 80, width: 53, height: 20 },
    { id: "2_5__hilite_2", ayah: 5, top: 447, left: 186, width: 190, height: 20 },
    { id: "2_5__hilite_3", ayah: 5, top: 415, left: 80, width: 296, height: 32 },
  ]);
});

test("buildPageHitboxes handles opening Page 1 and multi-surah Page 604 cleanly", () => {
  const page1 = buildPageHitboxes(1, {
    1: {
      "1_1": [166, 300],
      "1_2": [146, 326],
      "1_3": [244, 353],
      "1_4": [117, 353],
      "1_5": [133, 381],
      "1_6": [228, 408],
      "1_7": [191, 463],
    },
  });
  assert.equal(page1[0].surah, 1);
  assert.equal(page1[0].ayah, 1);
  assert.equal(page1[0].top, 290);
  assert.ok(page1.some((r) => r.verseKey === "1:7"));

  const page604 = buildPageHitboxes(604, {
    604: {
      "112_1": [226, 134],
      "112_2": [126, 134],
      "112_3": [193, 175],
      "112_4": [155, 214],
      "113_1": [228, 324],
      "114_1": [219, 533],
    },
  });
  assert.deepEqual(
    [...new Set(page604.map((r) => r.surah))],
    [112, 113, 114]
  );
  assert.equal(page604[0].top, 119);
  assert.ok(page604.find((r) => r.verseKey === "113:1"));
  assert.ok(page604.find((r) => r.verseKey === "114:1"));
});

test("hitboxStylePercent scales coordinates relative to 455x670 image viewport", () => {
  const style = hitboxStylePercent({ top: 335, left: 91, width: 227.5, height: 67 });
  assert.equal(style.top, `${(335 / IMAGE_VIEWPORT.height) * 100}%`);
  assert.equal(style.left, `${(91 / IMAGE_VIEWPORT.width) * 100}%`);
  assert.equal(style.width, "50%");
  assert.equal(style.height, "10%");
});
