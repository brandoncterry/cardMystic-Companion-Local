// SearchBar component
// Extracted from CardOverlay.tsx with ZERO modifications

import React from 'react';

interface SearchBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onSearch: () => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ searchQuery, setSearchQuery, onSearch }) => {
  return (
    <div style={{ marginBottom: '0px' }}>
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onSearch();
          }
        }}
        placeholder="Search CardMystic..."
        style={{
          width: '100%',
          padding: '8px 12px',
          border: '2px solid rgb(143, 110, 223)',
          borderRadius: '8px',
          fontSize: '12px',
          backgroundColor: 'rgb(34, 34, 34)',
          color: 'white',
          outline: 'none',
          transition: 'all 0.2s ease'
        }}
        onFocus={(e) => {
          e.currentTarget.style.backgroundColor = 'rgb(44, 44, 44)';
          e.currentTarget.style.boxShadow = '0 0 0 2px rgba(143, 110, 223, 0.3)';
        }}
        onBlur={(e) => {
          e.currentTarget.style.backgroundColor = 'rgb(34, 34, 34)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      />
    </div>
  );
};

export default SearchBar;