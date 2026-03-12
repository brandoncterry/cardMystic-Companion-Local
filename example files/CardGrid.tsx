// CardGrid component
// Extracted from CardOverlay.tsx with ZERO modifications

import React from 'react';
import type { CardMysticResponse, CardMysticCard, ScryfallCard } from '../../services/cardMysticApi';

interface CardGridProps {
  isRateLimited: boolean;
  isApiLoading: boolean;
  error: string;
  apiResults: CardMysticResponse | null;
  columnCount: number;
  isSidebar: boolean;
  height: number;
  displayedCount: number;
  cardPrices: Map<string, string>;
  cardFlipStates: Map<string, boolean>;
  flipAnimations: Map<string, boolean>;
  handleScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  handleCardFlip: (cardId: string, e: React.MouseEvent) => void;
  getPercentageColor: (percentage: number) => string;
  isDoubleFacedCard: (card: ScryfallCard) => boolean;
  getCardFaceImage: (card: ScryfallCard, isFlipped: boolean) => string | undefined;
}

const CardGrid: React.FC<CardGridProps> = ({
  isRateLimited,
  isApiLoading,
  error,
  apiResults,
  columnCount,
  isSidebar,
  height,
  displayedCount,
  cardPrices,
  cardFlipStates,
  flipAnimations,
  handleScroll,
  handleCardFlip,
  getPercentageColor,
  isDoubleFacedCard,
  getCardFaceImage
}) => {
  if (isRateLimited) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
        <div
          style={{
            width: '12px',
            height: '12px',
            border: '2px solid #ffb74d',
            borderTop: '2px solid #ff9800',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }}
        />
        <span style={{ color: '#ff9800', fontSize: '12px' }}>Rate limited - Please wait 1 second between searches...</span>
      </div>
    );
  }

  if (isApiLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
        <div
          style={{
            width: '12px',
            height: '12px',
            border: '2px solid #e0e0e0',
            borderTop: '2px solid #1a73e8',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }}
        />
        <span style={{ color: '#666', fontSize: '12px' }}>Searching CardMystic...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ marginTop: '8px', padding: '8px', backgroundColor: '#fff3e0', borderRadius: '4px', border: '1px solid #ffb74d' }}>
        <div style={{ fontSize: '11px', color: '#e65100', fontWeight: 'bold', marginBottom: '4px' }}>
          ⚠️ CardMystic API Issue
        </div>
        <div style={{ fontSize: '10px', color: '#bf360c', lineHeight: '1.3', marginBottom: '6px' }}>
          {error}
        </div>
        <div style={{ fontSize: '9px', color: '#757575', fontStyle: 'italic' }}>
          The card was detected from TCGPlayer, but CardMystic couldn't provide additional information right now.
        </div>
      </div>
    );
  }

  if (!apiResults || !apiResults.cards || apiResults.cards.length === 0) {
    return (
      <div style={{ marginTop: '8px', padding: '6px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
        <div style={{ fontSize: '11px', color: '#666' }}>No results found in CardMystic</div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '8px' }}>
      <div 
        style={{ 
          maxHeight: isSidebar ? 'calc(100vh - 120px)' : `${height - 120}px`, // Use viewport height in sidebar mode
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'grid',
          gridTemplateColumns: `repeat(${columnCount}, 1fr)`,
          gap: '8px',
          padding: '8px', // Extra space around cards for hover scaling
          paddingTop: '12px', // Extra space around cards for hover scaling
        }}
        onScroll={handleScroll}
        className="custom-scrollbar"
      >
        {apiResults.cards.slice(0, displayedCount).map((cardObj: CardMysticCard, index) => {
          const card = cardObj.card_data;
          const cardPrice = cardPrices.get(cardObj.card_data.id) || 'Loading...';
          const isFlipped = cardFlipStates.get(card.id) || false;
          const isFlipping = flipAnimations.get(card.id) || false;
          const isDFC = isDoubleFacedCard(card);
          const imageUrl = getCardFaceImage(card, isFlipped);
          
          // Debug logging for double-faced cards, especially beyond first 20
          if (isDFC && index >= 20) {
            console.log(`[CardOverlay] Double-faced card beyond first 20: ${card.name}`, {
              cardIndex: index,
              cardId: card.id,
              isDFC,
              hasImageUrl: !!imageUrl,
              imageUrl,
              hasCardFaces: !!card.card_faces,
              faceCount: card.card_faces?.length,
              cardFacesStructure: card.card_faces?.map(face => ({
                name: face.name,
                hasImageUris: !!face.image_uris,
                imageUriKeys: face.image_uris ? Object.keys(face.image_uris) : null
              }))
            });
          }
          
          // Create TCGPlayer search URL
          const tcgPlayerUrl = `https://www.tcgplayer.com/search/magic/product?productLineName=magic&q=${encodeURIComponent(card.name)}&view=grid`;
          
          return (
            <a
              key={cardObj.card_data.id}
              href={tcgPlayerUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                position: 'relative', // Allows this card to expand beyond its grid cell
                borderRadius: '10px',
                overflow: 'hidden',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                textDecoration: 'none',
                display: 'block',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                e.currentTarget.style.zIndex = '1000';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.zIndex = 'auto';
              }}
              title={`View "${card.name}" on TCGPlayer - Price: ${cardPrice}`}
            >
              {imageUrl ? (
                <div style={{ position: 'relative' }}>
                  <img
                    src={imageUrl}
                    alt={card.name}
                    style={{
                      width: '100%',
                      height: 'auto',
                      aspectRatio: '0.715',
                      objectFit: 'cover',
                      display: 'block',
                      transform: isFlipping ? 'rotateY(90deg)' : 'rotateY(0deg)',
                      transition: isFlipping ? 'transform 0.15s ease-in' : 'transform 0.15s ease-out'
                    }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const fallback = e.currentTarget.parentElement?.parentElement?.querySelector('.fallback-content') as HTMLElement;
                      if (fallback) fallback.style.display = 'flex';
                    }}
                  />
                  
                  {/* Double-faced card flip button */}
                  {isDFC && (
                    <button
                      onClick={(e) => handleCardFlip(card.id, e)}
                      style={{
                        position: 'absolute',
                        top: '50%',
                        right: '20px',
                        transform: 'translateY(-50%)',
                        width: '42px',
                        height: '42px',
                        borderRadius: '50%',
                        border: isFlipped ? '2px solid white' : '2px solid black',
                        backgroundColor: isFlipped ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.6)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 10,
                        transition: 'all 0.2s ease',
                        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
                        padding: '0'
                      }}
                      onMouseEnter={(e) => {
                        if (isFlipped) {
                          e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
                        } else {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.8)';
                        }
                        e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                      }}
                      onMouseLeave={(e) => {
                        if (isFlipped) {
                          e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
                        } else {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.6)';
                        }
                        e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                      }}
                      title="Flip card"
                    >
                      <svg 
                        focusable="false" 
                        aria-hidden="true" 
                        xmlns="http://www.w3.org/2000/svg" 
                        viewBox="0 0 1024 1024"
                        style={{
                          width: '24px',
                          height: '24px',
                          fill: isFlipped ? 'white' : 'black'
                        }}
                      >
                        <path d="M884.3,357.6c116.8,117.7,151.7,277-362.2,320V496.4L243.2,763.8L522,1031.3V860.8C828.8,839.4,1244.9,604.5,884.3,357.6z"></path>
                        <path d="M557.8,288.2v138.4l230.8-213.4L557.8,0v142.8c-309.2,15.6-792.1,253.6-426.5,503.8C13.6,527.9,30,330.1,557.8,288.2z"></path>
                      </svg>
                    </button>
                  )}
                </div>
              ) : null}
              
              <div
                className="fallback-content"
                style={{
                  display: imageUrl ? 'none' : 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '160px',
                  padding: '8px',
                  textAlign: 'center',
                  flexDirection: 'column',
                  backgroundColor: '#f8f9fa',
                  position: 'relative' // Enable absolute positioning for flip button
                }}
              >
                <div style={{ 
                  fontSize: '11px', 
                  fontWeight: 'bold', 
                  color: '#333',
                  marginBottom: '4px',
                  lineHeight: '1.2'
                }}>
                  {card.name}
                </div>
                <div style={{ fontSize: '9px', color: '#666' }}>
                  {card.set_name && `${card.set_name}`}
                </div>
                <div style={{ fontSize: '8px', color: '#999', marginTop: '4px' }}>
                  Click to view on TCGPlayer
                </div>
                <div style={{ fontSize: '10px', color: '#1a73e8', marginTop: '4px', fontWeight: 'bold' }}>
                  {cardPrice}
                </div>
                
                {/* Double-faced card flip button for fallback content */}
                {isDFC && (
                  <button
                    onClick={(e) => handleCardFlip(card.id, e)}
                    style={{
                      position: 'absolute',
                      top: '50%',
                      right: '8px',
                      transform: 'translateY(-50%)',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      border: '2px solid #8f6edf',
                      backgroundColor: 'rgba(143, 110, 223, 0.1)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 10,
                      transition: 'all 0.2s ease',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
                      padding: '0'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(143, 110, 223, 0.2)';
                      e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(143, 110, 223, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                    }}
                    title="Flip card (fallback mode)"
                  >
                    <svg 
                      focusable="false" 
                      aria-hidden="true" 
                      xmlns="http://www.w3.org/2000/svg" 
                      viewBox="0 0 1024 1024"
                      style={{
                        width: '18px',
                        height: '18px',
                        fill: '#8f6edf'
                      }}
                    >
                      <path d="M884.3,357.6c116.8,117.7,151.7,277-362.2,320V496.4L243.2,763.8L522,1031.3V860.8C828.8,839.4,1244.9,604.5,884.3,357.6z"></path>
                      <path d="M557.8,288.2v138.4l230.8-213.4L557.8,0v142.8c-309.2,15.6-792.1,253.6-426.5,503.8C13.6,527.9,30,330.1,557.8,288.2z"></path>
                    </svg>
                  </button>
                )}
              </div>

              {/* Price overlay - moved to bottom right, layered above percentage bar */}
              <div
                style={{
                  position: 'absolute',
                  bottom: '2px',
                  right: '4px',
                  backgroundColor: cardPrice === 'Loading...' ? 'rgba(108, 117, 125, 0.9)' : 'rgba(143, 110, 223, 0.9)',
                  color: 'white',
                  padding: '2px 6px',
                  borderRadius: '12px',
                  fontSize: '9px',
                  fontWeight: 'bold',
                  pointerEvents: 'none',
                  maxWidth: '80px',
                  textAlign: 'center',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  zIndex: 10 // Layer above percentage bar
                }}
                title={`${card.name} - Cheapest price: ${cardPrice}`}
              >
                {cardPrice === 'Loading...' ? (
                  <span style={{ fontSize: '8px' }}>Loading...</span>
                ) : (
                  cardPrice
                )}
              </div>

              {/* Percentage overlay - moved to bottom with color coding and proportional width */}
              <div
                style={{
                  position: 'absolute',
                  bottom: '0',
                  left: '0',
                  width: `${Math.max(15, Math.round(cardObj.score * 100))}%`, // Proportional width with minimum visibility
                  backgroundColor: getPercentageColor(Math.round(cardObj.score * 100)),
                  color: 'white',
                  padding: '4px 6px',
                  fontSize: '11px',
                  fontWeight: 'bold',
                  lineHeight: '1.1',
                  textAlign: 'center',
                  pointerEvents: 'none',
                  textShadow: '0 1px 2px rgba(0,0,0,0.7)', // Add text shadow for better readability
                  borderRadius: '0 8px 0 0' // Round only the top-right corner
                }}
                title={`Match confidence: ${Math.round(cardObj.score * 100)}%`}
              >
                {Math.round(cardObj.score * 100)}%
              </div>

            </a>
          );
        })}
      </div>
    </div>
  );
};

export default CardGrid;