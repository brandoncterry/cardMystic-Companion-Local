// CardSquare component - the closed state purple square
// Extracted from CardOverlay.tsx with ZERO modifications

import React, { useRef } from 'react';

interface CardSquareProps {
  onClick: () => void;
}

const CardSquare: React.FC<CardSquareProps> = ({ onClick }) => {
  const squareRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={squareRef}
      onClick={onClick}
      className="cardmystic-square"
      style={{
        position: 'fixed',
        right: '20px',
        top: '50%',
        transform: 'translateY(-50%)',
        width: '60px',
        height: '60px',
        background: 'white',
        borderRadius: '12px',
        border: '2px solid rgb(143, 110, 223)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        zIndex: 10000,
        boxShadow: '0 4px 12px rgba(143, 110, 223, 0.4)',
        fontFamily: '"Cinzel", "Times New Roman", serif',
        fontWeight: '900',
        fontSize: '24px',
        color: 'rgb(143, 110, 223)',
        letterSpacing: '1px',
        userSelect: 'none'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
        e.currentTarget.style.animationPlayState = 'paused';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
        e.currentTarget.style.animationPlayState = 'running';
      }}
      title="Click to open CardMystic suggestions"
    >
      CM
    </div>
  );
};

export default CardSquare;