import { useState } from 'react';
import './MushafPage.css';

// Coordinates copied from the supplied HTML. They are measured against the
// 455 x 670 px image viewport, not the outer 475 x 690 px book leaf.
const PAGE_HOTSPOTS = {
  2: [
    { id: '2_1__hilite_1', ayah: 1, top: 270, left: 80, width: 296, height: 20 },
    { id: '2_1__hilite_2', ayah: 1, top: 314, left: 278, width: 98, height: 20 },
    { id: '2_1__hilite_3', ayah: 1, top: 290, left: 80, width: 296, height: 24 },
    { id: '2_2__hilite_1', ayah: 2, top: 314, left: 80, width: 198, height: 20 },
    { id: '2_2__hilite_2', ayah: 2, top: 342, left: 279, width: 97, height: 20 },
    { id: '2_3__hilite_1', ayah: 3, top: 342, left: 80, width: 199, height: 20 },
    { id: '2_3__hilite_2', ayah: 3, top: 370, left: 226, width: 150, height: 20 },
    { id: '2_4__hilite_1', ayah: 4, top: 370, left: 80, width: 146, height: 20 },
    { id: '2_4__hilite_2', ayah: 4, top: 395, left: 133, width: 243, height: 20 },
    { id: '2_5__hilite_1', ayah: 5, top: 395, left: 80, width: 53, height: 20 },
    { id: '2_5__hilite_2', ayah: 5, top: 447, left: 186, width: 190, height: 20 },
    { id: '2_5__hilite_3', ayah: 5, top: 415, left: 80, width: 296, height: 32 },
  ],
};

const IMAGE_VIEWPORT = { width: 455, height: 670 };
const PAGE_SIZE = { width: 475, height: 690 };

/**
 * Exact-image Mushaf page renderer.
 *
 * pageNumber: page image number, e.g. 2 or 3.
 * onAyahSelect: receives { pageNumber, ayah } when a hit area is clicked.
 * selectedAyah: optional controlled selected ayah; omit for internal state.
 * debugHitboxes: draws hit-area outlines while calibrating page coordinates.
 */
export default function MushafPage({
  pageNumber = 2,
  onAyahSelect,
  selectedAyah: selectedAyahProp,
  debugHitboxes = false,
}) {
  const [internalSelectedAyah, setInternalSelectedAyah] = useState(1);
  const selectedAyah = selectedAyahProp ?? internalSelectedAyah;
  const hotspots = PAGE_HOTSPOTS[pageNumber] ?? [];
  const imagePath = `/mushaf/pages/${pageNumber}.png`;

  function selectAyah(ayah) {
    if (selectedAyahProp == null) setInternalSelectedAyah(ayah);
    onAyahSelect?.({ pageNumber, surah: 2, ayah, verseKey: `2:${ayah}` });
  }

  return (
    <section className="mushaf-page-shell" aria-label={`Mushaf page ${pageNumber}`}>
      <div className="mushaf-page-leaf">
        <div className="mushaf-page-image-area">
          <img
            className="mushaf-page-image"
            src={imagePath}
            width={456}
            height={672}
            alt={`Mushaf page ${pageNumber}`}
            draggable="false"
          />

          {hotspots.map((area) => {
            const isSelected = selectedAyah === area.ayah;
            return (
              <button
                key={area.id}
                type="button"
                className={[
                  'mushaf-ayah-hitbox',
                  isSelected ? 'is-selected' : '',
                  debugHitboxes ? 'show-debug' : '',
                ].filter(Boolean).join(' ')}
                style={{
                  top: `${(area.top / IMAGE_VIEWPORT.height) * 100}%`,
                  left: `${(area.left / IMAGE_VIEWPORT.width) * 100}%`,
                  width: `${(area.width / IMAGE_VIEWPORT.width) * 100}%`,
                  height: `${(area.height / IMAGE_VIEWPORT.height) * 100}%`,
                }}
                onClick={() => selectAyah(area.ayah)}
                aria-label={`Select page ${pageNumber}, ayah ${area.ayah}`}
                aria-pressed={isSelected}
                title={`Ayah ${area.ayah}`}
              />
            );
          })}
        </div>
      </div>

      {hotspots.length === 0 && (
        <p className="mushaf-page-note">
          Page artwork is loaded. Add verified hitbox coordinates for this page
          before enabling ayah selection.
        </p>
      )}
    </section>
  );
}

export { PAGE_HOTSPOTS, IMAGE_VIEWPORT, PAGE_SIZE };
