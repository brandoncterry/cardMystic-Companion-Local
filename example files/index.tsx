import React, { useState, useEffect } from 'react';
import { cardMysticApi, type CardMysticResponse, type CardMysticCard, type ScryfallCard } from '../../services/cardMysticApi';
import { scryfallApi } from '../../services/scryfallApi';

// Types
import type { CardOverlayProps } from '../../types/CardOverlay.types';

// Services
import {
  saveDimensions,
  loadDimensions,
  saveSidebarWidth,
  loadSidebarWidth,
  saveDisplayState,
  loadDisplayState,
  saveLastOpenMode,
  loadLastOpenMode
} from '../../services/chromeStorage';

// Utils
import {
  getPercentageColor,
  calculateColumns,
  calculateResponsiveSidebarWidth
} from '../../utils/CardOverlay.utils';

// Hooks
import { useCardDetection } from '../../hooks/useCardDetection';
import { useDraggable } from '../../hooks/useDraggable';
import { useResizable } from '../../hooks/useResizable';
import { useCardFlip } from '../../hooks/useCardFlip';

// Components
import CardSquare from './CardSquare';
import CardGrid from './CardGrid';
import SearchBar from './SearchBar';
import ResizeHandles from './ResizeHandles';

const CardOverlay: React.FC<CardOverlayProps> = ({ onClose: _onClose }) => {
  const [cardName, setCardName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [apiResults, setApiResults] = useState<CardMysticResponse | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isApiLoading, setIsApiLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [displayedCount, setDisplayedCount] = useState<number>(20);
  // Removed loadedCount state - price fetching now uses displayedCount + buffer logic
  const [cardPrices, setCardPrices] = useState<Map<string, string>>(new Map());
  
  // NEW: Rate limiting and duplicate request prevention state
  const [lastApiRequestTime, setLastApiRequestTime] = useState<number>(0);
  const [lastSearchQuery, setLastSearchQuery] = useState<string>('');
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  
  // State for expanded view and closed state (no minimized state)
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isClosed, setIsClosed] = useState<boolean>(true); // Start in closed state
  
  // NEW: Sidebar mode state
  const [isSidebar, setIsSidebar] = useState<boolean>(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(280); // Start with minimum, will be loaded from storage
  const [sidebarWidthIsCustom, setSidebarWidthIsCustom] = useState<boolean>(false);
  const [sidebarWidthInitialized, setSidebarWidthInitialized] = useState<boolean>(false);
  
  // NEW: State for height resizing (delta-based like dragging)
  const [height, setHeight] = useState<number>(600); // default height
  const [width, setWidth] = useState<number>(480); // default width

  // Use appropriate width for column calculation based on mode
  const currentDisplayWidth = isSidebar && isExpanded ? sidebarWidth : width;
  const columnCount = calculateColumns(currentDisplayWidth);

  // Helper functions
  const fetchCardPrices = async (cards: CardMysticCard[]) => {
    // Calculate how many cards we should have prices for based on current display + buffer
    const targetPriceCount = Math.min(displayedCount + 40, cards.length);
    const cardsToLoad = cards.slice(0, targetPriceCount);
    const newPrices = new Map(cardPrices);
    
    // Only fetch prices for cards we don't already have
    const cardsToFetch = cardsToLoad.filter(cardObj => 
      !newPrices.has(cardObj.card_data.id)
    );

    if (cardsToFetch.length === 0) {
      console.log(`All prices already loaded for ${targetPriceCount} cards (displayed: ${displayedCount})`);
      return;
    }

    console.log(`Fetching prices for ${cardsToFetch.length} cards (target: ${targetPriceCount}, displayed: ${displayedCount}, total: ${cards.length})...`);

    // Fetch prices progressively to respect rate limits
    for (const cardObj of cardsToFetch) {
      try {
        // Set loading state for this specific card
        newPrices.set(cardObj.card_data.id, 'Loading...');
        setCardPrices(new Map(newPrices));
        
        const price = await scryfallApi.getCardPrice(cardObj.card_name);
        newPrices.set(cardObj.card_data.id, price);
        
        // Update state after each price fetch for progressive loading
        setCardPrices(new Map(newPrices));
      } catch (error) {
        console.log('Error fetching price for', cardObj.card_name, '- setting to N/A');
        newPrices.set(cardObj.card_data.id, 'N/A');
        setCardPrices(new Map(newPrices));
      }
      
      // Small delay between requests to be respectful to Scryfall
      await new Promise(resolve => setTimeout(resolve, 150));
    }
  };

  const searchCardMystic = async (name: string, forceSearch: boolean = false, source: string = 'unknown') => {
    if (!name || name.length === 0) {
      console.log(`CardMystic API: Empty card name provided from source: ${source}`);
      return;
    }
    
    const trimmedName = name.trim();
    const currentTime = Date.now();
    
    // Enhanced logging for card name processing
    console.log(`CardMystic API: Processing card name from ${source}:`);
    console.log(`  - Original name: ${JSON.stringify(name)}`);
    console.log(`  - Trimmed name: ${JSON.stringify(trimmedName)}`);
    console.log(`  - Current URL: ${window.location.href}`);
    
    // Check if this is a duplicate request (unless forced)
    if (!forceSearch && trimmedName === lastSearchQuery) {
      console.log(`CardMystic API: Skipping duplicate search for "${trimmedName}" from source: ${source}`);
      return;
    }
    
    // Check rate limiting (1 request per second)
    const timeSinceLastRequest = currentTime - lastApiRequestTime;
    if (!forceSearch && timeSinceLastRequest < 1000) {
      const remainingTime = 1000 - timeSinceLastRequest;
      console.log(`CardMystic API: Rate limited. Source: ${source}. Please wait ${remainingTime}ms before next search.`);
      setIsRateLimited(true);
      
      // Auto-clear rate limit flag after remaining time
      setTimeout(() => {
        setIsRateLimited(false);
      }, remainingTime);
      
      return;
    }

    setIsApiLoading(true);
    setIsRateLimited(false);
    setError('');
    setLastApiRequestTime(currentTime);
    
    console.log(`CardMystic API: Starting search for "${trimmedName}" from source: ${source}`);
    
    // Log potential issues with the card name
    if (/[^\x00-\x7F]/.test(trimmedName)) {
      console.log(`CardMystic API: Warning - Card name contains non-ASCII characters: ${trimmedName}`);
    }
    
    if (trimmedName.includes('//') || trimmedName.includes(' / ')) {
      console.log(`CardMystic API: Note - Double-faced or split card name detected: ${trimmedName}`);
    }
    
    try {
      const results = await cardMysticApi.searchCards(trimmedName);
      
      console.log(`CardMystic API: Search completed for "${trimmedName}"`);
      console.log(`CardMystic API: Results summary:`, {
        hasError: !!results.error,
        cardCount: results.cards?.length || 0,
        error: results.error
      });
      
      setApiResults(results);
      setDisplayedCount(20);
      // Price fetching now handled by displayedCount + buffer
      setCardPrices(new Map()); // Reset prices for new search
      setLastSearchQuery(trimmedName); // Update last successful search
      
      if (results.error) {
        console.error(`CardMystic API: Search error for "${trimmedName}":`, results.error);
        setError(results.error);
      } else if (results.cards && results.cards.length > 0) {
        console.log(`CardMystic API: Found ${results.cards.length} cards for "${trimmedName}"`);
        console.log(`CardMystic API: Top 3 results:`, results.cards.slice(0, 3).map(card => ({
          name: card.card_name,
          score: card.score,
          set: card.card_data.set_name
        })));
        // Start fetching prices with buffer (displayedCount + 40)
        fetchCardPrices(results.cards);
      } else {
        console.log(`CardMystic API: No cards found for "${trimmedName}"`);
        setError(`No similar cards found for "${trimmedName}"`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to search CardMystic API';
      console.error(`CardMystic API: Search exception for "${trimmedName}":`, err);
      setError(errorMessage);
    } finally {
      setIsApiLoading(false);
    }
  };

  const getCurrentSet = () => {
    return Math.floor((displayedCount - 1) / 20) + 1;
  };

  const loadMoreCards = () => {
    if (apiResults && apiResults.cards && displayedCount < apiResults.cards.length) {
      const newDisplayedCount = Math.min(displayedCount + 20, apiResults.cards.length);
      const currentSet = getCurrentSet();
      const newSet = Math.floor((newDisplayedCount - 1) / 20) + 1;
      
      console.log(`Moving from set ${currentSet} to set ${newSet}, displaying ${newDisplayedCount} cards`);
      
      setDisplayedCount(newDisplayedCount);
      
      // Always fetch prices when displaying more cards (handles edge cases near API limits)
      console.log(`Triggering price fetch for new displayed cards: ${newDisplayedCount}`);
      fetchCardPrices(apiResults.cards);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;
    
    if (scrollPercentage > 0.8 && apiResults && displayedCount < apiResults.cards!.length) {
      loadMoreCards();
    }
  };

  // Use hooks
  useCardDetection({
    cardName,
    setCardName,
    setSearchQuery,
    setIsVisible,
    setDisplayedCount,
    setIsExpanded,
    setIsClosed,
    saveDisplayState,
    searchCardMystic,
    setIsLoading,
    setError
  });

  const {
    targetRef,
    isDragging,
    position,
    setPosition,
    moveProps
  } = useDraggable({ isExpanded, width, height, setHeight });

  const {
    isResizing,
    isResizingWidth,
    isResizingCorner,
    resizeProps,
    leftResizeProps,
    rightResizeProps,
    bottomLeftCornerResizeProps,
    bottomRightCornerResizeProps,
    currentSidebarWidthRef
  } = useResizable({
    width,
    height,
    position,
    sidebarWidth,
    isSidebar,
    sidebarWidthIsCustom,
    sidebarWidthInitialized,
    setWidth,
    setHeight,
    setPosition,
    setSidebarWidth,
    setSidebarWidthIsCustom,
    saveDimensions,
    saveSidebarWidth,
    calculateResponsiveSidebarWidth
  });

  const {
    cardFlipStates,
    flipAnimations,
    handleCardFlip
  } = useCardFlip();

  // Load saved dimensions, sidebar settings, and display state on component mount
  useEffect(() => {
    const initializeDimensions = async () => {
      try {
        const savedDimensions = await loadDimensions();
        if (savedDimensions) {
          setWidth(savedDimensions.width);
          setHeight(savedDimensions.height);
        }
        
        // Load sidebar width settings with proper fallback
        const savedSidebarSettings = await loadSidebarWidth();
        if (savedSidebarSettings && savedSidebarSettings.width >= 280) {
          // Use saved custom width
          console.log(`[CardOverlay] Loading saved sidebar width: ${savedSidebarSettings.width}px (custom: ${savedSidebarSettings.isCustom})`);
          setSidebarWidth(savedSidebarSettings.width);
          setSidebarWidthIsCustom(savedSidebarSettings.isCustom);
          currentSidebarWidthRef.current = savedSidebarSettings.width;
        } else {
          // Calculate default responsive width for first-time users
          const defaultWidth = calculateResponsiveSidebarWidth(window.innerWidth);
          console.log(`[CardOverlay] No valid saved sidebar width, using responsive default: ${defaultWidth}px`);
          setSidebarWidth(defaultWidth);
          setSidebarWidthIsCustom(false);
          currentSidebarWidthRef.current = defaultWidth;
          saveSidebarWidth(defaultWidth, false);
        }
        setSidebarWidthInitialized(true);
        
        // Load the initial display mode
        const savedMode = await loadDisplayState();
        if (savedMode) {
          console.log('[CardOverlay] Restoring saved display mode:', savedMode);
          switch (savedMode) {
            case 'closed':
              setIsClosed(true);
              setIsExpanded(false);
              setIsSidebar(false);
              break;
            case 'expanded':
              setIsClosed(false);
              setIsExpanded(true);
              setIsSidebar(false);
              break;
            case 'sidebar':
              setIsClosed(false);
              setIsExpanded(true);
              setIsSidebar(true);
              // Adjust page layout for sidebar mode on mount
              const tcgExtension = (window as any).tcgPlayerExtension;
              if (tcgExtension && tcgExtension.adjustPageLayoutForSidebar) {
                tcgExtension.adjustPageLayoutForSidebar(sidebarWidth);
              }
              break;
          }
        }
      } catch (error) {
        console.error('[CardOverlay] Error loading saved settings:', error);
      }
    };
    
    initializeDimensions();
  }, []);

  // REMOVED: This useEffect was causing duplicate price fetching
  // Price fetching is now handled directly in searchCardMystic and loadMoreCards functions

  const handleClose = async () => {
    // Save the current open mode before closing
    if (isSidebar) {
      await saveLastOpenMode('sidebar');
    } else if (isExpanded) {
      await saveLastOpenMode('expanded');
    }
    
    // Restore page layout if closing from sidebar mode
    if (isSidebar) {
      const tcgExtension = (window as any).tcgPlayerExtension;
      if (tcgExtension && tcgExtension.restorePageLayout) {
        tcgExtension.restorePageLayout();
      }
    }
    setIsClosed(true);
    // Save the closed state
    saveDisplayState('closed');
  };

  // NEW: Toggle between sidebar and popup modes
  const toggleSidebarMode = async () => {
    const newIsSidebar = !isSidebar;
    setIsSidebar(newIsSidebar);
    
    // When switching to sidebar mode, ensure we're in expanded state and update width
    if (newIsSidebar) {
      setIsExpanded(true);
      setIsClosed(false);
      
      // Use current sidebar width (which should already be loaded from storage or calculated)
      let targetSidebarWidth = sidebarWidth;
      
      // If no custom width is set, calculate responsive width
      if (!sidebarWidthIsCustom) {
        targetSidebarWidth = calculateResponsiveSidebarWidth(window.innerWidth);
        console.log(`[CardOverlay] Switching to sidebar mode with responsive width: ${targetSidebarWidth}px`);
        setSidebarWidth(targetSidebarWidth);
        currentSidebarWidthRef.current = targetSidebarWidth;
      } else {
        console.log(`[CardOverlay] Switching to sidebar mode with custom width: ${targetSidebarWidth}px`);
      }
      
      // Adjust page layout for sidebar
      const tcgExtension = (window as any).tcgPlayerExtension;
      if (tcgExtension && tcgExtension.adjustPageLayoutForSidebar) {
        tcgExtension.adjustPageLayoutForSidebar(sidebarWidth);
      }
      
      // Save sidebar mode
      saveDisplayState('sidebar');
    } else {
      // Restore to expanded popup mode (default)
      setIsSidebar(false);
      
      // Save expanded mode
      saveDisplayState('expanded');
    }
  };

  const handleSquareClick = async () => {
    // Load the last open mode to determine what state to restore
    const lastOpenMode = await loadLastOpenMode();
    
    // Reset position to upper right when opening from square (after window resize)
    setPosition({
      x: window.innerWidth - width - 20, // Dynamic width + 20px margin
      y: 20
    });
    
    setIsClosed(false);
    setIsExpanded(true);
    
    if (lastOpenMode === 'sidebar') {
      // Restore to sidebar mode
      setIsSidebar(true);
      
      // Adjust page layout for sidebar
      const tcgExtension = (window as any).tcgPlayerExtension;
      if (tcgExtension && tcgExtension.adjustPageLayoutForSidebar) {
        tcgExtension.adjustPageLayoutForSidebar(sidebarWidth);
      }
      
      // Save sidebar mode
      saveDisplayState('sidebar');
    } else {
      // Restore to expanded popup mode (default)
      setIsSidebar(false);
      
      // Save expanded mode
      saveDisplayState('expanded');
    }
  };

  const handleManualSearch = async () => {
    if (!searchQuery.trim()) return;
    
    const trimmedQuery = searchQuery.trim();
    
    // Check if this is the same as the last search
    if (trimmedQuery === lastSearchQuery) {
      console.log('Skipping duplicate manual search for:', trimmedQuery);
      return;
    }
    
    // Check rate limiting
    const currentTime = Date.now();
    const timeSinceLastRequest = currentTime - lastApiRequestTime;
    if (timeSinceLastRequest < 1000) {
      const remainingTime = 1000 - timeSinceLastRequest;
      console.log(`Rate limited. Please wait ${Math.ceil(remainingTime / 1000)} second(s) before searching.`);
      setIsRateLimited(true);
      
      // Auto-clear rate limit flag after remaining time
      setTimeout(() => {
        setIsRateLimited(false);
      }, remainingTime);
      
      return;
    }
    
    // Use Colbert search for manual queries
    const results = await cardMysticApi.searchCardsColbert(trimmedQuery);
    
    // Update state with Colbert results using same structure
    setApiResults(results);
    setDisplayedCount(20);
    // Price fetching handled by displayedCount + buffer
    setCardPrices(new Map());
    setLastSearchQuery(trimmedQuery);
    setLastApiRequestTime(Date.now());
    
    if (results.error) {
      setError(results.error);
    } else if (results.cards && results.cards.length > 0) {
      // Start fetching prices with buffer (displayedCount + 40)
      fetchCardPrices(results.cards);
    }
    
    console.log('Manual Colbert search completed for:', trimmedQuery, 'Found:', results.cards?.length || 0, 'cards');
  };

  // Helper functions for double-faced cards
  const isDoubleFacedCard = (card: ScryfallCard): boolean => {
    const isDFC = !!(card.card_faces && card.card_faces.length >= 2);
    
    // Debug logging for double-faced card detection issues
    if (card.card_faces && card.card_faces.length > 0 && card.card_faces.length < 2) {
      console.warn(`[CardOverlay] Card has card_faces but < 2 faces: ${card.name}`, {
        cardId: card.id,
        faceCount: card.card_faces.length,
        faces: card.card_faces.map(face => ({ name: face.name, hasImageUris: !!face.image_uris }))
      });
    }
    
    return isDFC;
  };

  const getCardFaceImage = (card: ScryfallCard, isFlipped: boolean): string | undefined => {
    if (isDoubleFacedCard(card) && card.card_faces) {
      const faceIndex = isFlipped ? 1 : 0;
      const targetFace = card.card_faces[faceIndex];
      const fallbackFace = card.card_faces[0];
      
      // Enhanced fallback chain for double-faced cards
      let imageUrl = 
        targetFace?.image_uris?.normal ||        // Try target face normal
        targetFace?.image_uris?.large ||         // Try target face large
        targetFace?.image_uris?.small ||         // Try target face small
        fallbackFace?.image_uris?.normal ||      // Try first face normal
        fallbackFace?.image_uris?.large ||       // Try first face large
        fallbackFace?.image_uris?.small ||       // Try first face small
        card.image_uris?.normal ||               // Try main card normal
        card.image_uris?.large ||                // Try main card large
        card.image_uris?.small;                  // Try main card small

      // Debug logging for cards that fail to find images
      if (!imageUrl) {
        console.warn(`[CardOverlay] No image found for double-faced card: ${card.name}`, {
          cardId: card.id,
          isFlipped,
          faceIndex,
          hasCardFaces: !!card.card_faces,
          faceCount: card.card_faces?.length,
          targetFaceHasImageUris: !!targetFace?.image_uris,
          fallbackFaceHasImageUris: !!fallbackFace?.image_uris,
          mainCardHasImageUris: !!card.image_uris,
          cardStructure: {
            targetFaceImageKeys: targetFace?.image_uris ? Object.keys(targetFace.image_uris) : null,
            fallbackFaceImageKeys: fallbackFace?.image_uris ? Object.keys(fallbackFace.image_uris) : null,
            mainCardImageKeys: card.image_uris ? Object.keys(card.image_uris) : null
          }
        });
      }
      
      return imageUrl;
    }
    return card.image_uris?.normal || card.image_uris?.large || card.image_uris?.small;
  };

  // Original expanded results render function
  const renderExpandedResults = () => {
    return (
      <CardGrid
        isRateLimited={isRateLimited}
        isApiLoading={isApiLoading}
        error={error}
        apiResults={apiResults}
        columnCount={columnCount}
        isSidebar={isSidebar}
        height={height}
        displayedCount={displayedCount}
        cardPrices={cardPrices}
        cardFlipStates={cardFlipStates}
        flipAnimations={flipAnimations}
        handleScroll={handleScroll}
        handleCardFlip={handleCardFlip}
        getPercentageColor={getPercentageColor}
        isDoubleFacedCard={isDoubleFacedCard}
        getCardFaceImage={getCardFaceImage}
      />
    );
  };

  if (!isVisible && !isLoading) {
    return null;
  }

  // Render closed state as purple square
  if (isClosed) {
    return <CardSquare onClick={handleSquareClick} />;
  }

  // Calculate container styles based on display mode
  const getContainerStyles = () => {
    const baseStyles = {
      backgroundColor: 'rgb(255, 255, 255)',
      border: '2px solid rgb(143, 110, 223)',
      borderRadius: '8px',
      padding: '2px 10px',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
      zIndex: 10000,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      lineHeight: '1.4',
      display: 'flex',
      flexDirection: 'column' as const,
      gap: '8px',
      transition: isDragging || isResizing || isResizingWidth || isResizingCorner ? 'none' : 'all 0.3s ease'
    };

    if (isSidebar && isExpanded) {
      // Sidebar mode: fixed to right side of screen
      return {
        ...baseStyles,
        position: 'fixed' as const,
        right: '0px',
        top: '0px',
        width: `${sidebarWidth}px`,
        height: '100vh',
        minWidth: '280px',
        maxHeight: 'none',
        borderRadius: '0px', // No border radius when docked to edge
      };
    } else {
      // Popup mode: existing behavior
      return {
        ...baseStyles,
        position: 'fixed' as const,
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: isExpanded ? `${width}px` : '320px',
        minWidth: '200px',
        height: isExpanded ? `${height}px` : 'auto',
        maxHeight: isExpanded ? 'none' : 'auto'
      };
    }
  };

  return (
    <div
      ref={targetRef}
      style={getContainerStyles()}
      role="dialog"
      aria-label="Card information display"
    >
      {isLoading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '16px',
              height: '16px',
              border: '2px solid #e0e0e0',
              borderTop: '2px solid #1a73e8',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }}
          />
          <span style={{ color: '#666' }}>Loading card information...</span>
        </div>
      ) : (
        <>
          {/* Sidebar toggle button positioned next to close button */}
          {isExpanded && (
            <button
              onClick={toggleSidebarMode}
              style={{
                position: 'absolute',
                top: '8px',
                right: '32px', // Position to the left of close button
                background: 'none',
                border: 'none',
                fontSize: '14px',
                cursor: 'pointer',
                color: '#ccc',
                padding: '0',
                width: '20px',
                height: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                transition: 'all 0.2s ease',
                zIndex: 10001
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f0f0f0';
                e.currentTarget.style.color = '#333';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = '#666';
              }}
              aria-label={isSidebar ? "Switch to popup mode" : "Switch to sidebar mode"}
              title={isSidebar ? "Switch to popup mode" : "Switch to sidebar mode"}
            >
              {isSidebar ? '⧉' : '⫸'}
            </button>
          )}
          
          {/* Close button positioned absolutely in top right of entire window */}
          <button
            onClick={handleClose}
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              background: 'none',
              border: 'none',
              fontSize: '18px',
              cursor: 'pointer',
              color: '#ccc',
              padding: '0',
              width: '20px',
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              transition: 'all 0.2s ease',
              zIndex: 10001
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f0f0f0';
              e.currentTarget.style.color = '#333';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = '#666';
            }}
            aria-label="Close card information overlay"
          >
            ×
          </button>
          
          {/* Invisible drag area (disabled in sidebar mode) */}
          <div
            style={{
              height: '24px',
              width: '100%',
              marginBottom: '0px',
              cursor: isSidebar ? 'default' : (isDragging ? 'grabbing' : 'grab'),
              minHeight: '32px',
              flexShrink: 0
            }}
            onMouseDown={isSidebar ? undefined : moveProps.onMouseDown}
            title={isSidebar ? "" : "Drag to move window"}
          />
          
          {/* Search bar below drag area */}
          {isExpanded && (
            <SearchBar
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onSearch={handleManualSearch}
            />
          )}
          
          {cardName && isExpanded && renderExpandedResults()}
          
          {/* Resize handles */}
          <ResizeHandles
            isExpanded={isExpanded}
            isSidebar={isSidebar}
            resizeProps={resizeProps}
            leftResizeProps={leftResizeProps}
            rightResizeProps={rightResizeProps}
            bottomLeftCornerResizeProps={bottomLeftCornerResizeProps}
            bottomRightCornerResizeProps={bottomRightCornerResizeProps}
          />
        </>
      )}
      
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes slideUp {
          from { transform: translateY(10px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0) scale(0.3); }
          25% { transform: translateX(-2px) scale(0.32); }
          75% { transform: translateX(2px) scale(0.32); }
        }
        
        @keyframes softPulse {
          0%, 100% { transform: translateY(-50%) scale(1); box-shadow: 0 4px 12px rgba(143, 110, 223, 0.4); }
          50% { transform: translateY(-50%) scale(1.05); box-shadow: 0 6px 16px rgba(143, 110, 223, 0.6); }
        }
        
        @keyframes rotateY90 {
          from { transform: rotateY(0deg); }
          to { transform: rotateY(90deg); }
        }
        
        @keyframes rotateYBack90 {
          from { transform: rotateY(90deg); }
          to { transform: rotateY(0deg); }
        }
        
        /* Custom scrollbar */
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 4px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(143, 110, 223, 0.3);
          border-radius: 4px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(143, 110, 223, 0.5);
        }
        
        /* Apply purple glow animation only to the square - using more specific selector */
        .cardmystic-square {
          animation: softPulse 3s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default CardOverlay;