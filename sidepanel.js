// Module-level state for loaded deck
let currentCards = [];
let currentCommander = null;

// Dynamic column calculation
function updateGridColumns() {
    const grid = document.getElementById('recommendations');
    if (!grid) return;

    const containerWidth = grid.offsetWidth;
    const columnCount = Math.min(5, Math.floor(containerWidth / 273) + 1);
    grid.style.gridTemplateColumns = `repeat(${columnCount}, 1fr)`;
}

// Set up ResizeObserver to update columns when panel is resized
const gridResizeObserver = new ResizeObserver(() => {
    updateGridColumns();
});

function renderRecommendations(results) {
    const container = document.getElementById('recommendations');
    container.innerHTML = '';

    if (!results || results.length === 0) {
        document.getElementById('status-message').textContent = "No recommendations returned.";
        return;
    }

    for (const rec of results) {
        const cardEl = document.createElement('div');
        cardEl.className = 'card';

        const imgUrl = rec.scryfall_id
            ? `https://api.scryfall.com/cards/${rec.scryfall_id}?format=image`
            : `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(rec.card_name)}&format=image`;

        const rankBadge = rec.rank != null ? `<div class="card-rank">#${rec.rank}</div>` : '';
        const scoreBadge = rec.score != null ? `<div class="card-score">${rec.score.toFixed(2)}</div>` : '';

        cardEl.innerHTML = `
            <img src="${imgUrl}" loading="lazy" alt="${rec.card_name}">
            <div class="card-name">${rec.card_name}</div>
            ${rankBadge}
            ${scoreBadge}
        `;

        cardEl.addEventListener('click', () => {
            window.open(`https://scryfall.com/search?q=${encodeURIComponent(`!"${rec.card_name}"`)}`, '_blank');
        });

        container.appendChild(cardEl);
    }

    updateGridColumns();
    document.getElementById('status-message').textContent = "";
}

async function loadDeckCards() {
    const statusEl = document.getElementById('status-message');
    const headerEl = document.getElementById('deck-name');

    statusEl.textContent = "Loading deck cards...";
    currentCards = [];
    currentCommander = null;

    try {
        const result = await chrome.runtime.sendMessage({ action: "GET_DECK_CARDS" });

        if (!result || result.error) {
            statusEl.textContent = result?.error || "Could not load deck. Make sure you're on a Moxfield deck page.";
            return;
        }

        if (!result.cards || result.cards.length === 0) {
            statusEl.textContent = "No cards found in this deck.";
            return;
        }

        currentCards = result.cards;

        // Extract commander
        const commanders = result.cards.filter(c => c.board === 'commanders');
        if (commanders.length > 0) {
            currentCommander = commanders[0].name;
        }

        headerEl.textContent = result.deckName;
        statusEl.textContent = "Deck loaded \u2014 enter a query and click Get Recommendations.";
    } catch (error) {
        console.error(error);
        statusEl.textContent = "Error loading deck. Make sure you're on a Moxfield deck page.";
    }
}

function showSetup() {
    document.getElementById('setup').style.display = 'block';
    document.getElementById('app').style.display = 'none';
}

function showApp() {
    document.getElementById('setup').style.display = 'none';
    document.getElementById('app').style.display = 'block';
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.getElementById('recommendations');
    if (grid) {
        updateGridColumns();
        gridResizeObserver.observe(grid);
    }

    // Check if CardMystic URL is configured
    const { hasCardMysticUrl } = await chrome.runtime.sendMessage({ action: "CHECK_SETUP" });

    if (!hasCardMysticUrl) {
        showSetup();
    } else {
        showApp();
        loadDeckCards();
    }

    // Save button
    document.getElementById('save-key-btn').addEventListener('click', async () => {
        const url = document.getElementById('cardmystic-url-input').value.trim();

        if (!url) {
            alert('CardMystic URL is required.');
            return;
        }

        const urlResult = await chrome.runtime.sendMessage({ action: "SET_CARDMYSTIC_URL", url });

        if (urlResult?.success) {
            showApp();
            loadDeckCards();
        }
    });

    // Get Recommendations button
    document.getElementById('recommend-btn').addEventListener('click', async () => {
        if (currentCards.length === 0) {
            document.getElementById('status-message').textContent = "No deck loaded. Navigate to a Moxfield deck page and refresh.";
            return;
        }

        const query = document.getElementById('query-input').value.trim();
        const count = parseInt(document.getElementById('count-input').value, 10) || 10;
        const statusEl = document.getElementById('status-message');
        const btn = document.getElementById('recommend-btn');

        btn.disabled = true;
        statusEl.textContent = "Fetching recommendations...";

        try {
            const result = await chrome.runtime.sendMessage({
                action: "GET_RECOMMENDATIONS",
                cards: currentCards.map(c => c.name),
                commander: currentCommander,
                query,
                n: count,
            });

            if (!result || result.error) {
                statusEl.textContent = result?.error || "Error fetching recommendations.";
                return;
            }

            renderRecommendations(result.results);
        } catch (error) {
            console.error(error);
            statusEl.textContent = "Error fetching recommendations.";
        } finally {
            btn.disabled = false;
        }
    });

    // Refresh button
    document.getElementById('refresh-btn').addEventListener('click', () => {
        document.getElementById('recommendations').innerHTML = '';
        document.getElementById('deck-name').textContent = "Loading...";
        document.getElementById('status-message').textContent = "";
        loadDeckCards();
    });
});
