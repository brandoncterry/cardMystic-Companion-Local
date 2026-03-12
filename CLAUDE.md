# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chrome extension (Manifest V3) that displays cards from the current Moxfield deck in a side panel. A content script on moxfield.com obtains a JWT via the user's session cookies and uses it as a Bearer token for Moxfield API calls.

## Build

No build step required. All files are standalone and loaded directly by Chrome.

To load for testing: go to `chrome://extensions`, enable Developer Mode, and "Load unpacked" pointing to the project root.

## Architecture

**Content script (`content.js`):** Single ISOLATED-world content script injected on moxfield.com. Uses XHR with `withCredentials: true` to access session cookies (enabled by `cookies` permission + `host_permissions`). Receives `FETCH_DECK` messages via `chrome.runtime.onMessage`, obtains a JWT by POSTing to `/v1/startup/authenticated`, fetches deck data from `/v3/decks/all/{deckId}`, parses it into `{ deckName, cards }`, and returns the result via `sendResponse()`. Includes 14-minute token caching (JWT expires in 15 min).

**Background script (`background.js`):** Service worker that:
- Routes `GET_DECK_CARDS` from sidepanel → extracts deck ID from active tab URL → forwards `FETCH_DECK` to content script → returns result
- Handles `CHECK_SETUP` message: checks if CardMystic URL is configured
- Handles `SET_CARDMYSTIC_URL` / `GET_CARDMYSTIC_URL` messages
- Handles `GET_RECOMMENDATIONS` message: calls CardMystic API

**Side panel (`sidepanel.html` + `sidepanel.js` + `sidepanel.css`):** Standalone (not bundled). On first run, prompts for CardMystic API URL. After URL is saved, fetches and renders deck cards via messaging to the background script. Displays a responsive card grid with Scryfall images.

**Communication flow:**
- Side panel sends `CHECK_SETUP` → background checks `chrome.storage.local` for CardMystic URL
- Side panel sends `GET_DECK_CARDS` → background extracts deck ID → sends `FETCH_DECK` to content.js → content script fetches with XHR + withCredentials → returns result via `sendResponse`
- Side panel sends `GET_RECOMMENDATIONS` → background calls CardMystic API

**Key APIs used:**
- `api2.moxfield.com/v1/startup/authenticated` — JWT token via session cookies
- `api2.moxfield.com/v3/decks/all/{deckId}` — full deck data (requires Bearer token)
- `api.scryfall.com/cards/named?exact={name}&format=image` — card images

## Key Patterns

- Authentication uses XHR with `withCredentials: true` in the ISOLATED world content script, which sends session cookies via `cookies` permission + `host_permissions`. Token is cached for 14 minutes to minimize API calls
- The grid uses a `ResizeObserver` with formula `min(5, floor(width / 273) + 1)` for responsive columns
- Cards are grouped by board (commanders, companions, mainboard, sideboard, maybeboard)
- Moxfield API rate limit: max 1 request per second

## Reference Files

- `drag_fix.md` — Research notes on fixing Moxfield's drag-and-drop (React `onMouseDown` blocking native drag). Not currently implemented but kept for future reference.
- `example files/` — Reference React components (not part of the extension)
