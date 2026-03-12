# Moxfield Deck Access — Implementation Guide for Web Extension

## Overview

This document describes a validated method for fetching Moxfield deck data (including private and unlisted decks) from a browser extension content script. The approach was live-tested against the Moxfield API on 2026-03-12.

---

## How Moxfield Authentication Works

Moxfield uses a two-step authentication flow:

1. **Session cookie → JWT**: On page load, the app calls `POST /v1/startup/authenticated`. Because the content script runs on `moxfield.com`, the browser automatically attaches the user's HTTP-only session cookies. The endpoint returns a short-lived JWT `access_token` (valid for ~15 minutes).

2. **JWT → API access**: All deck API calls require that JWT as an `Authorization: Bearer <token>` header. Cookies alone are **not** sufficient for the deck endpoints.

> ⚠️ **XHR, not fetch()**: The startup endpoint requires `withCredentials: true` to send HTTP-only cookies. Standard `fetch()` with `credentials: 'include'` also works in a content script context, but XHR has been validated to work reliably.

---

## Endpoints

### Step 1 — Get JWT Token

```
POST https://api2.moxfield.com/v1/startup/authenticated
Content-Type: application/json
(session cookies sent automatically by browser)

Body: {}
```

**Response shape:**
```json
{
  "refresh": {
    "access_token": "<JWT>",
    "refresh_token": "<uuid>",
    "token_type": "Bearer",
    "user_name": "...",
    "email_address": "...",
    "expiration": "2026-03-12T13:53:25Z",
    "expires_in_minutes": 15,
    "permissions": ["adult"],
    "preferences": { ... },
    "user_id": "...",
    "collectionPublicId": "..."
  },
  "wishList": { ... },
  "allLists": [ ... ],
  "muted": [ ... ],
  "follows": [ ... ]
}
```

The token is at: `data.refresh.access_token`

---

### Step 2 — Fetch Deck

```
GET https://api2.moxfield.com/v3/decks/all/{publicId}
Authorization: Bearer <token>
x-moxfield-version: 2026.03.10.1
```

- `publicId` is the alphanumeric ID in the deck URL: `moxfield.com/decks/{publicId}`
- Works for **public**, **unlisted**, and **private** decks (private requires the logged-in owner)
- Without the Bearer token, private/unlisted decks return **HTTP 404**

**Top-level response fields (selected):**
```json
{
  "id": "...",
  "name": "Deck Name",
  "description": "...",
  "format": "commander",
  "visibility": "private",
  "publicUrl": "https://moxfield.com/decks/...",
  "publicId": "...",
  "createdByUser": { ... },
  "colors": [...],
  "colorIdentity": [...],
  "boards": { ... },
  "tokens": [ ... ],
  "hubs": [ ... ],
  "createdAtUtc": "...",
  "lastUpdatedAtUtc": "...",
  "bracket": null
}
```

---

## Board Structure

The `boards` object contains all zones. All board types follow the same card entry format.

```json
{
  "boards": {
    "commanders":     { "cards": { ... } },
    "companions":     { "cards": { ... } },
    "mainboard":      { "cards": { ... } },
    "sideboard":      { "cards": { ... } },
    "maybeboard":     { "cards": { ... } },
    "signatureSpells":{ "cards": { ... } },
    "attractions":    { "cards": { ... } },
    "stickers":       { "cards": { ... } },
    "contraptions":   { "cards": { ... } },
    "planes":         { "cards": { ... } },
    "schemes":        { "cards": { ... } },
    "tokens":         { "cards": { ... } }
  }
}
```

Each board's `cards` is a **keyed object** (not an array), where each key is a card identifier and the value is a card entry:

```json
{
  "quantity": 1,
  "boardType": "mainboard",
  "finish": "nonFoil",
  "isFoil": false,
  "isAlter": false,
  "isProxy": false,
  "excludedFromColor": false,
  "card": {
    "name": "Dread Presence",
    "set": "m20",
    "collectorNumber": "...",
    ...
  }
}
```

---

## Implementation

### Content Script Function

```js
/**
 * Fetches a Moxfield deck list using the two-step auth flow.
 * Must be called from a content script running on a moxfield.com page
 * so that session cookies are sent automatically.
 *
 * @param {string} publicId - The deck's public ID from the URL
 * @returns {Promise<Object>} Full deck data object from Moxfield API v3
 */
async function getMoxfieldDeck(publicId) {
  // Step 1: Exchange session cookies for a Bearer token
  const token = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://api2.moxfield.com/v1/startup/authenticated');
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.withCredentials = true;
    xhr.onload = () => {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        resolve(data.refresh.access_token);
      } else {
        reject(new Error(`Startup failed: ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error on startup call'));
    xhr.send(JSON.stringify({}));
  });

  // Step 2: Fetch the deck with the Bearer token
  const deckData = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `https://api2.moxfield.com/v3/decks/all/${publicId}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('x-moxfield-version', '2026.03.10.1');
    xhr.onload = () => {
      if (xhr.status === 200) {
        resolve(JSON.parse(xhr.responseText));
      } else {
        reject(new Error(`Deck fetch failed: ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error on deck fetch'));
    xhr.send();
  });

  return deckData;
}

// Usage: extract publicId from the current deck URL
const publicId = window.location.pathname.match(/\/decks\/([A-Za-z0-9_-]+)/)?.[1];
if (publicId) {
  const deck = await getMoxfieldDeck(publicId);
  const commanders = deck.boards.commanders.cards;
  const mainboard  = deck.boards.mainboard.cards;
  // iterate Object.entries(mainboard) to get [cardId, cardEntry] pairs
}
```

---

## Manifest / Permissions Requirements

The content script must be allowed to make cross-origin requests to the Moxfield API. Add the following to `manifest.json`:

```json
{
  "permissions": ["cookies"],
  "host_permissions": [
    "https://moxfield.com/*",
    "https://api2.moxfield.com/*"
  ],
  "content_scripts": [
    {
      "matches": ["https://moxfield.com/*"],
      "js": ["content.js"]
    }
  ]
}
```

---

## Token Caching

The JWT expires in **15 minutes**. For extensions that make multiple API calls in a session, cache the token and its expiry rather than calling the startup endpoint on every request:

```js
let _cachedToken = null;
let _tokenExpiry = 0;

async function getToken() {
  if (_cachedToken && Date.now() < _tokenExpiry - 60_000) {
    return _cachedToken;
  }
  const token = await fetchNewToken(); // calls the startup endpoint
  _cachedToken = token;
  _tokenExpiry = Date.now() + 14 * 60 * 1000; // 14 min to be safe
  return token;
}
```

---

## Error Handling Notes

| HTTP Status | Meaning |
|---|---|
| 200 | Success |
| 401 | Token missing or malformed |
| 403 | Authenticated but not authorized (e.g. someone else's private deck) |
| 404 | Deck not found, or private/unlisted and no valid token provided |

---

## Validation Status

| Test | Result |
|---|---|
| Startup endpoint returns JWT | ✅ Confirmed |
| Public deck accessible without token | ✅ Confirmed |
| Private deck returns 404 without token | ✅ Confirmed |
| Private deck accessible with Bearer token (owner) | ✅ Confirmed |
| Board structure matches documented shape | ✅ Confirmed |

*Validated: 2026-03-12 against `api2.moxfield.com`*
