window.chrome = {
    runtime: {
        onMessage: {
            addListener: (callback) => {
                console.log("Mock Chrome: Listener added");
                window.messageListener = callback;
            }
        }
    }
};

// Mock window.location for deck ID extraction
Object.defineProperty(window, 'location', {
    value: {
        pathname: '/decks/test-deck-id'
    },
    writable: true
});
