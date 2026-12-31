import test from "node:test";
import assert from "node:assert/strict";
import {
  MUSHAF_TOTAL_PAGES,
  clampMushafPage,
  findPageForAyah,
  findSurahStartPage,
  juzForPage,
  mushafPageUrl,
  normalizeMushafGlyphs,
  padMushafPage,
  pageForJuz,
  resolveMushafPage,
  wordIdKey,
} from "../src/lib/mushafModel.js";

test("page clamping, padding, URL generation, and Juz mapping cover boundaries", () => {
  assert.equal(MUSHAF_TOTAL_PAGES, 604);
  assert.equal(clampMushafPage(0), 1);
  assert.equal(clampMushafPage(-5), 1);
  assert.equal(clampMushafPage(999), 604);
  assert.equal(padMushafPage(1), "001");
  assert.equal(padMushafPage(604), "604");
  assert.ok(mushafPageUrl(7).endsWith("/page-007.json"));
  assert.equal(juzForPage(1), 1);
  assert.equal(juzForPage(22), 2);
  assert.equal(juzForPage(604), 30);
  assert.equal(pageForJuz(30), 582);
  assert.equal(wordIdKey(112, 1, 2), "112:1:2");
});

test("resolveMushafPage handles multi-surah transition page 604 accurately", () => {
  const samplePage604 = {
    page: 604,
    verses: [
      {
        surah_number: 112,
        ayah_number: 1,
        words: [
          { word_index: 1, text: "قُلْ" },
          { word_index: 2, text: "هُوَ" },
          { word_index: 3, text: "ٱللَّهُ" },
          { word_index: 4, text: "أَحَدٌ" },
        ],
      },
      {
        surah_number: 113,
        ayah_number: 1,
        words: [
          { word_index: 1, text: "قُلْ" },
          { word_index: 2, text: "أَعُوذُ" },
        ],
      },
      {
        surah_number: 114,
        ayah_number: 1,
        words: [{ word_index: 1, text: "قُلْ" }],
      },
    ],
    lines: [
      { type: "surah-header", text: "سُورَةُ الإِخْلَاصِ" },
      { type: "basmala" },
      {
        type: "ayah-line",
        tokens: [
          { s: 112, a: 1, w: 1 },
          { s: 112, a: 1, w: 2 },
          { s: 112, a: 1, w: 3 },
          { s: 112, a: 1, w: 4 },
        ],
      },
      { type: "surah-header", text: "سُورَةُ الفَلَقِ" },
      { type: "basmala" },
      {
        type: "ayah-line",
        tokens: [
          { s: 113, a: 1, w: 1 },
          { s: 113, a: 1, w: 2 },
        ],
      },
      { type: "surah-header", text: "سُورَةُ النَّاسِ" },
      {
        type: "ayah-line",
        tokens: [{ s: 114, a: 1, w: 1 }],
      },
    ],
  };

  const resolved = resolveMushafPage(samplePage604);
  assert.equal(resolved.page, 604);
  assert.equal(resolved.juz, 30);
  assert.deepEqual(resolved.surahNumbers, [112, 113, 114]);
  assert.equal(resolved.lines[2].tokens[3].key, "112:1:4");
  assert.equal(resolved.lines[2].tokens[3].isLastWordOnPage, true);
  assert.equal(resolved.lines[2].tokens[0].isLastWordOnPage, false);
  assert.equal(resolved.lines[2].tokens[0].verseText, "قُلْ هُوَ ٱللَّهُ أَحَدٌ");
  // Missing canonical Basmala before Surah 114 is injected cleanly at index 7.
  assert.equal(resolved.lines[7].type, "basmala");
  assert.equal(resolved.lines[8].tokens[0].surah, 114);
});

test("normalizeMushafGlyphs maps U+06DF to U+0652 for KFGQPC HAFS v18 rendering", () => {
  assert.equal(normalizeMushafGlyphs("كَفَرُوا\u06DF أُو\u06DFلَٰٓئِكَ"), "كَفَرُوا\u0652 أُو\u0652لَٰٓئِكَ");
  assert.equal(normalizeMushafGlyphs("بِسْمِ ٱللَّهِ"), "بِسْمِ ٱللَّهِ");
});

test("findSurahStartPage and findPageForAyah resolve canonical positions", () => {
  const meta = [
    { id: 1, start_page: 1 },
    { id: 2, start_page: 2 },
    { id: 114, start_page: 604 },
  ];
  assert.equal(findSurahStartPage(meta, 1), 1);
  assert.equal(findSurahStartPage(meta, 114), 604);

  const verseToPage = [
    { surah_number: 1, ayah_number: 1 },
    { surah_number: 2, ayah_number: 1 },
    { surah_number: 2, ayah_number: 6 },
    { surah_number: 2, ayah_number: 17 },
  ];
  assert.equal(findPageForAyah(verseToPage, 1, 5), 1);
  assert.equal(findPageForAyah(verseToPage, 2, 5), 2);
  assert.equal(findPageForAyah(verseToPage, 2, 6), 3);
  assert.equal(findPageForAyah(verseToPage, 2, 18), 4);
});
