// ResizeHandles component
// Extracted from CardOverlay.tsx with ZERO modifications

import React from 'react';

interface ResizeHandlesProps {
  isExpanded: boolean;
  isSidebar: boolean;
  resizeProps: {
    onMouseDown: (e: React.MouseEvent) => void;
    style: React.CSSProperties;
  };
  leftResizeProps: {
    onMouseDown: (e: React.MouseEvent) => void;
    style: React.CSSProperties;
  };
  rightResizeProps: {
    onMouseDown: (e: React.MouseEvent) => void;
    style: React.CSSProperties;
  };
  bottomLeftCornerResizeProps: {
    onMouseDown: (e: React.MouseEvent) => void;
    style: React.CSSProperties;
  };
  bottomRightCornerResizeProps: {
    onMouseDown: (e: React.MouseEvent) => void;
    style: React.CSSProperties;
  };
}

const ResizeHandles: React.FC<ResizeHandlesProps> = ({
  isExpanded,
  isSidebar,
  resizeProps,
  leftResizeProps,
  rightResizeProps,
  bottomLeftCornerResizeProps,
  bottomRightCornerResizeProps
}) => {
  return (
    <>
      {/* NEW: Resize handle (only show when expanded and not in sidebar mode) */}
      {isExpanded && !isSidebar && (
        <div
          style={{
            position: 'absolute',
            bottom: '0',
            left: '0',
            right: '0',
            height: '8px',
            backgroundColor: 'transparent',
            zIndex: 10001,
            ...resizeProps.style
          }}
          onMouseDown={resizeProps.onMouseDown}
        >
          {/* Visual resize indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: '2px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '40px',
              height: '3px',
              backgroundColor: 'rgb(143, 110, 223)',
              borderRadius: '2px',
              opacity: 0.6,
              transition: 'opacity 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
            }}
          />
        </div>
      )}
      
      {/* NEW: Left width resize handle (show when expanded - works in both popup and sidebar modes) */}
      {isExpanded && (
        <div
          style={{
            position: 'absolute',
            top: '0',
            left: '0',
            bottom: '0',
            width: '8px',
            backgroundColor: 'transparent',
            zIndex: 10001,
            ...leftResizeProps.style
          }}
          onMouseDown={leftResizeProps.onMouseDown}
        >
          {/* Visual resize indicator */}
          <div
            style={{
              position: 'absolute',
              left: '2px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '3px',
              height: '40px',
              backgroundColor: 'rgb(143, 110, 223)',
              borderRadius: '2px',
              opacity: 0.6,
              transition: 'opacity 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
            }}
          />
        </div>
      )}
      
      {/* NEW: Right width resize handle (only show when expanded and not in sidebar mode) */}
      {isExpanded && !isSidebar && (
        <div
          style={{
            position: 'absolute',
            top: '0',
            right: '0',
            bottom: '0',
            width: '8px',
            backgroundColor: 'transparent',
            zIndex: 10001,
            ...rightResizeProps.style
          }}
          onMouseDown={rightResizeProps.onMouseDown}
        >
          {/* Visual resize indicator */}
          <div
            style={{
              position: 'absolute',
              right: '2px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '3px',
              height: '40px',
              backgroundColor: 'rgb(143, 110, 223)',
              borderRadius: '2px',
              opacity: 0.6,
              transition: 'opacity 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
            }}
          />
        </div>
      )}
      
      {/* NEW: Bottom-left corner resize handle (only show when expanded and not in sidebar mode) */}
      {isExpanded && !isSidebar && (
        <div
          style={{
            position: 'absolute',
            bottom: '0',
            left: '0',
            width: '12px',
            height: '12px',
            backgroundColor: 'transparent',
            zIndex: 10002,
            ...bottomLeftCornerResizeProps.style
          }}
          onMouseDown={bottomLeftCornerResizeProps.onMouseDown}
        >
          {/* Visual corner resize indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: '2px',
              left: '2px',
              width: '8px',
              height: '8px',
              backgroundColor: 'rgb(143, 110, 223)',
              borderRadius: '2px',
              opacity: 0.6,
              transition: 'opacity 0.2s ease',
              transform: 'rotate(45deg)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
            }}
          />
        </div>
      )}
      
      {/* NEW: Bottom-right corner resize handle (only show when expanded and not in sidebar mode) */}
      {isExpanded && !isSidebar && (
        <div
          style={{
            position: 'absolute',
            bottom: '0',
            right: '0',
            width: '12px',
            height: '12px',
            backgroundColor: 'transparent',
            zIndex: 10002,
            ...bottomRightCornerResizeProps.style
          }}
          onMouseDown={bottomRightCornerResizeProps.onMouseDown}
        >
          {/* Visual corner resize indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: '2px',
              right: '2px',
              width: '8px',
              height: '8px',
              backgroundColor: 'rgb(143, 110, 223)',
              borderRadius: '2px',
              opacity: 0.6,
              transition: 'opacity 0.2s ease',
              transform: 'rotate(45deg)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
            }}
          />
        </div>
      )}
    </>
  );
};

export default ResizeHandles;