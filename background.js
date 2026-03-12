// Background service worker
// Routes messages between sidepanel and content script

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error(error));

// Extract deck ID from a Moxfield URL
function extractDeckId(url) {
    const match = url?.match(/moxfield\.com\/decks\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
}

// Fetch recommendations from CardMystic API
async function fetchRecommendations(cardMysticUrl, { cards, commander, query, n }) {
    const url = `${cardMysticUrl.replace(/\/+$/, '').replace(/\/recommend$/, '')}/recommend`;
    const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cards, commander, query, n }),
    });
    if (!resp.ok) {
        throw new Error(`CardMystic API returned ${resp.status}: ${resp.statusText}`);
    }
    const data = await resp.json();
    return data.results;
}

// Message handler
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "GET_DECK_CARDS") {
        (async () => {
            try {
                const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                const deckId = extractDeckId(tab?.url);
                if (!deckId) {
                    sendResponse({ error: "Not on a Moxfield deck page." });
                    return;
                }
                const result = await chrome.tabs.sendMessage(tab.id, { action: 'FETCH_DECK', deckId });
                sendResponse(result);
            } catch (e) {
                console.error("Error fetching deck:", e);
                if (e.message?.includes('Receiving end does not exist')) {
                    sendResponse({ error: "Content script not loaded. Make sure you're on a Moxfield page and try refreshing." });
                } else {
                    sendResponse({ error: e.message });
                }
            }
        })();
        return true;
    }

    if (request.action === "CHECK_SETUP") {
        chrome.storage.local.get("cardMysticUrl", ({ cardMysticUrl }) => {
            sendResponse({ hasCardMysticUrl: !!cardMysticUrl });
        });
        return true;
    }

    if (request.action === "SET_CARDMYSTIC_URL") {
        (async () => {
            try {
                await chrome.storage.local.set({ cardMysticUrl: request.url });
                sendResponse({ success: true });
            } catch (e) {
                console.error("Error setting CardMystic URL:", e);
                sendResponse({ error: e.message });
            }
        })();
        return true;
    }

    if (request.action === "GET_CARDMYSTIC_URL") {
        chrome.storage.local.get("cardMysticUrl", ({ cardMysticUrl }) => {
            sendResponse({ url: cardMysticUrl || null });
        });
        return true;
    }

    if (request.action === "GET_RECOMMENDATIONS") {
        (async () => {
            try {
                const { cardMysticUrl } = await chrome.storage.local.get("cardMysticUrl");
                if (!cardMysticUrl) {
                    sendResponse({ error: "CardMystic API URL not configured." });
                    return;
                }
                const results = await fetchRecommendations(cardMysticUrl, {
                    cards: request.cards,
                    commander: request.commander,
                    query: request.query,
                    n: request.n,
                });
                sendResponse({ results });
            } catch (e) {
                console.error("Error fetching recommendations:", e);
                sendResponse({ error: e.message });
            }
        })();
        return true;
    }
});
