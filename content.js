// Single content script (ISOLATED world) for fetching Moxfield deck data
// Uses XHR with withCredentials to access session cookies via host_permissions

const MOXFIELD_VERSION = '2026.03.10.1';

// Token cache (JWT expires in 15 min, cache for 14 min)
let cachedToken = null;
let tokenExpiry = 0;
const TOKEN_CACHE_MS = 14 * 60 * 1000;

function xhrRequest(method, url, headers = {}, withCreds = false, body = null) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url);
        xhr.withCredentials = withCreds;
        for (const [key, value] of Object.entries(headers)) {
            xhr.setRequestHeader(key, value);
        }
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    resolve(JSON.parse(xhr.responseText));
                } catch (e) {
                    reject(new Error('Failed to parse response JSON'));
                }
            } else {
                reject(new Error(`HTTP ${xhr.status}: ${xhr.statusText}`));
            }
        };
        xhr.onerror = () => reject(new Error('Network request failed'));
        xhr.ontimeout = () => reject(new Error('Request timed out'));
        xhr.timeout = 15000;
        xhr.send(body);
    });
}

async function getAccessToken() {
    if (cachedToken && Date.now() < tokenExpiry) {
        return cachedToken;
    }

    const data = await xhrRequest(
        'POST',
        'https://api2.moxfield.com/v1/startup/authenticated',
        { 'Content-Type': 'application/json' },
        true,
        JSON.stringify({})
    );

    const token = data?.refresh?.access_token;
    if (!token) {
        throw new Error('Not logged into Moxfield');
    }

    cachedToken = token;
    tokenExpiry = Date.now() + TOKEN_CACHE_MS;
    return token;
}

async function fetchDeck(deckId, token) {
    return xhrRequest(
        'GET',
        `https://api2.moxfield.com/v3/decks/all/${deckId}`,
        {
            'Authorization': `Bearer ${token}`,
            'x-moxfield-version': MOXFIELD_VERSION,
        },
        true
    );
}

function parseDeckData(data) {
    const deckName = data?.name || 'Unknown Deck';
    const cards = [];

    const boards = ['commanders', 'companions', 'mainboard', 'sideboard', 'maybeboard'];
    for (const boardName of boards) {
        const board = data?.boards?.[boardName];
        if (board?.cards && Object.keys(board.cards).length > 0) {
            for (const cardObj of Object.values(board.cards)) {
                cards.push({
                    name: cardObj.card.name,
                    quantity: cardObj.quantity || 1,
                    board: boardName,
                    type_line: cardObj.card.type_line || '',
                    scryfallId: cardObj.card.scryfall_id || null,
                });
            }
        }
    }

    return { deckName, cards };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action !== 'FETCH_DECK') {
        return false;
    }

    (async () => {
        try {
            const token = await getAccessToken();
            const data = await fetchDeck(request.deckId, token);
            const result = parseDeckData(data);
            sendResponse(result);
        } catch (e) {
            console.error('CardMystic content script error:', e);
            sendResponse({ error: e.message });
        }
    })();

    return true; // keep sendResponse channel open for async reply
});
