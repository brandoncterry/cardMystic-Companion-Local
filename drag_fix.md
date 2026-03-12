Yes, it's absolutely possible to add this feature via your web extension. Here's what I found and how to approach it:

**Why it doesn't work natively on Moxfield**

The card images on Moxfield are standard `<img>` elements (class `img-card`) that are natively `draggable=true`. However, their parent `div.cursor-grab` has a React `onMouseDown` handler that calls `e.preventDefault()`. This kills the browser's native drag-and-drop initiation. This handler likely exists for Moxfield's internal card reordering/interaction system (the "grab" cursor suggests click-to-drag reorganization).

On Scryfall, by contrast, the card images are plain `<img>` tags with no mousedown interception, so the browser's native image drag just works out of the box.

**How to implement it in your extension**

Your content script needs to intercept and neutralize that `preventDefault()` call on `mousedown` for the card images, then set up proper drag data. Here's the core approach:

1. **Stop the mousedown prevention** — Add a capturing-phase `mousedown` listener on the card images (or their `.cursor-grab` ancestor) that calls `e.stopImmediatePropagation()`. This will prevent Moxfield's React handler from firing and blocking the drag. You'll want to be selective — only do this when the user intends to drag off-page (e.g., check a modifier key, or only intercept for a specific interaction pattern) so you don't break Moxfield's normal card interaction.

2. **Set drag data via `dragstart`** — Add a `dragstart` event listener on the `.img-card` elements. In it, use `e.dataTransfer.setData()` to set the card image URL, card name, or any structured data your extension needs. The image URL pattern is `https://assets.moxfield.net/cards/card-{id}-normal.webp`. You can also get card identity from the parent `.decklist-card` element's `data-hash` attribute.

3. **Handle cross-origin images** — The card images come from `assets.moxfield.net` (cross-origin), so if you want to set a custom drag image via `e.dataTransfer.setDragImage()`, you may need to either use the image element directly (which works) or pre-fetch and draw to a canvas using your extension's permissions.

A rough content script skeleton would look like:

```js
document.addEventListener('mousedown', (e) => {
  const img = e.target.closest('.img-card');
  if (img && /* your condition, e.g. modifier key */) {
    e.stopImmediatePropagation();
  }
}, true); // capturing phase is key

document.addEventListener('dragstart', (e) => {
  const img = e.target.closest('.img-card');
  if (img) {
    const cardEl = img.closest('.decklist-card');
    const hash = cardEl?.getAttribute('data-hash');
    e.dataTransfer.setData('text/uri-list', img.src);
    e.dataTransfer.setData('text/plain', img.alt);
    // Add any custom MIME types your extension listens for
    e.dataTransfer.effectAllowed = 'copy';
  }
}, true);
```

**Key considerations:**

- Using the **capturing phase** (`true` as the third argument) is essential so your listener fires before Moxfield's React event system (which uses delegation on the root).
- You'll probably want a way to toggle between "drag to extension" mode and Moxfield's normal card interaction, since `stopImmediatePropagation` will break things like card click-to-view if applied unconditionally. A modifier key (like holding Alt while dragging) is a clean approach.
- There's no restrictive Content Security Policy on Moxfield beyond `block-all-mixed-content`, so your content script should work without issues.