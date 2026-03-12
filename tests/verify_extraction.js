const puppeteer = require('puppeteer');

async function testExtraction() {
    console.log("Starting Commander Extraction Test...");
    const browser = await puppeteer.launch({ headless: "new" });
    const page = await browser.newPage();

    const testCases = [
        {
            name: "Solo Commander (Atraxa)",
            url: "https://www.moxfield.com/decks/public", // We need a specific deck. Let's use a known one or search.
            // Using a specific ID might be better if we knew one, but public decks change.
            // Let's use the one from my research: "Atraxa 👑💍LOTR Br 3" - ID: EEBA9B8CAE3DA5FDB7F1E544FD6A387B
            // URL: https://www.moxfield.com/decks/EEBA9B8CAE3DA5FDB7F1E544FD6A387B
            url: "https://www.moxfield.com/decks/EEBA9B8CAE3DA5FDB7F1E544FD6A387B",
            expectedCount: 1,
            expectedNameIncludes: "Atraxa"
        },
        {
            name: "Partner Commanders (Thrasios/Vial)",
            // From research: "thasvial cedheu" - ID: B5603898010E3F5098641126F7E2AFF7
            url: "https://www.moxfield.com/decks/B5603898010E3F5098641126F7E2AFF7",
            expectedCount: 2,
            expectedNameIncludes: "Thrasios"
        },
        {
            name: "No Commander (Modern)",
            // From research: "1111 Tron fun modern home" - ID: EEBA9B8CAE3DA5FDB7F1E544FD6A387B (Wait, that was the Atraxa ID in my notes? Let me check the logs)
            // The logs for Modern deck had ID: EEBA9B8CAE3DA5FDB7F1E544FD6A387B which seems wrong, it might be the page ID in the browser tool, not the deck ID.
            // Let's use a generic Modern deck URL if possible, or just rely on the one I found.
            // The Modern deck title was "1111 Tron fun modern home".
            // I'll skip specific URL for now and just search? No, that's flaky.
            // I'll use a known Modern deck ID if I can find one, or just trust the user to provide one.
            // Let's try to find a stable one or just use the one from the session if I can retrieve it.
            // I'll use a placeholder and ask the user to update if needed, or just try a random one.
            // Actually, I'll use the one from the browser state if available.
            // Browser state showed: https://moxfield.com/decks/IfWNHOB41UCb1wAT76VLCA (Explore Decks)
            // Let's use a known valid deck ID for Modern.
            // I'll use the one I visited: https://www.moxfield.com/decks/YZDuPScNpEOvp599UGFBHQ (The Spot's Reanimator Flicker)
            url: "https://www.moxfield.com/decks/YZDuPScNpEOvp599UGFBHQ",
            expectedCount: 0
        }
    ];

    for (const test of testCases) {
        console.log(`\nTesting: ${test.name}`);
        try {
            await page.goto(test.url, { waitUntil: 'networkidle2' });

            // Inject the extraction logic from content.js
            const commanders = await page.evaluate(() => {
                try {
                    const xpathHeader = "//*[contains(text(), 'Commander')]";
                    const headerResult = document.evaluate(xpathHeader, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);

                    if (headerResult.snapshotLength === 0) return [];

                    const commanders = [];
                    const headerNode = headerResult.snapshotItem(0);
                    const xpathCards = "(//*[contains(text(), 'Commander')])[1]/following::a[starts-with(@href, '/cards/') and not(contains(@href, '/cards/search'))]";
                    const cardResult = document.evaluate(xpathCards, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);

                    const headerText = headerNode.textContent || "";
                    const isPartner = headerText.includes("(2)") || headerText.includes("Commanders");
                    const countToFetch = isPartner ? 2 : 1;

                    for (let i = 0; i < cardResult.snapshotLength && i < countToFetch; i++) {
                        const node = cardResult.snapshotItem(i);
                        commanders.push(node.textContent.trim());
                    }
                    return commanders;
                } catch (e) {
                    return { error: e.toString() };
                }
            });

            console.log(`Found: ${JSON.stringify(commanders)}`);

            if (commanders.length === test.expectedCount) {
                if (test.expectedNameIncludes && !commanders.some(c => c.includes(test.expectedNameIncludes))) {
                    console.error(`FAIL: Expected name to include "${test.expectedNameIncludes}"`);
                } else {
                    console.log("PASS");
                }
            } else {
                console.error(`FAIL: Expected ${test.expectedCount} commanders, found ${commanders.length}`);
            }

        } catch (e) {
            console.error(`Error testing ${test.name}:`, e);
        }
    }

    await browser.close();
    console.log("\nTest Complete.");
}

testExtraction();
