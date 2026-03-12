# Bug Fix: Moxfield Startup Endpoint Returning 400 Bad Request

## Problem

The CardMystic content script fails to authenticate with the Moxfield API. The `POST /v1/startup/authenticated` endpoint returns **HTTP 400 (Bad Request)** instead of 200.

Console errors:
```
CardMystic content script error: Error: HTTP 400:
    at xhr.onload (content.js:27:24)

POST https://api2.moxfield.com/v1/startup/authenticated 400 (Bad Request)
    (anonymous) @ content.js:33
    xhrRequest  @ content.js:12
    getAccessToken @ content.js:42
```

## Root Cause

The `xhrRequest` helper function (content.js:12) is sending the POST request **without a JSON body**. The Moxfield startup endpoint requires both:

1. The `Content-Type: application/json` header
2. A valid JSON body — at minimum an empty object `{}`

Calling `xhr.send()`, `xhr.send(null)`, or `xhr.send('')` all result in a 400. Only `xhr.send(JSON.stringify({}))` succeeds.

### Tested against live API on 2026-03-12:

| Send call | Content-Type header | HTTP status |
|---|---|---|
| `xhr.send(JSON.stringify({}))` | `application/json` | **200 ✅** |
| `xhr.send()` (no argument) | `application/json` | **400 ❌** |
| `xhr.send('')` | `application/json` | **400 ❌** |
| `xhr.send(null)` | `application/json` | **400 ❌** |
| `xhr.send(JSON.stringify({}))` | *(none)* | **415 ❌** |

## Fix

Locate the `xhrRequest` function in `content.js` (around line 12). Ensure that when it makes the POST to the startup endpoint, it sends a JSON body.

### What to change

In the `xhrRequest` function or wherever `xhr.send()` is called for POST requests, the body must be `JSON.stringify({})` — not `undefined`, `null`, or an empty string.

**Before (broken):**
```js
// Somewhere in xhrRequest or getAccessToken — the send() call is missing the body
xhr.send();
// or
xhr.send(null);
```

**After (fixed):**
```js
xhr.send(JSON.stringify({}));
```

Also confirm these two headers are set on the request:
```js
xhr.setRequestHeader('Content-Type', 'application/json');
```

### Where to look

Based on the stack trace:
- `xhrRequest` at **content.js:12** — this is the generic XHR helper. Check if it accepts and forwards a `body` parameter for POST requests.
- `getAccessToken` at **content.js:42** — this calls `xhrRequest` for the startup endpoint. Check if it passes `{}` (or `JSON.stringify({})`) as the body argument.

The most likely issue is one of:
1. `getAccessToken` doesn't pass a body to `xhrRequest`
2. `xhrRequest` ignores the body parameter and always calls `xhr.send()` without arguments

## Verification

After applying the fix, reload any Moxfield deck page. The console should no longer show 400 errors from the startup endpoint, and the extension should successfully retrieve the Bearer token for authenticated deck access.
