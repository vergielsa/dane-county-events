import React from 'react';

function FilterBar({
  categories,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  selectedDate = '',
  onDateChange = () => {},
  subTypes = null,
  activeSubType = 'All',
  onSubTypeChange = () => {},
}) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  return (
    <>
      <div className="controls">
        <div className="search-wrap">
          <span className="search-icon">⌕</span>
          <input
            type="text"
            placeholder="Search events, venues..."
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
          />
        </div>
        <div className={`date-pick${selectedDate ? ' has-date' : ''}`}>
          <span className="date-pick-icon" aria-hidden="true">📅</span>
          <input
            type="date"
            aria-label="Pick a date"
            value={selectedDate}
            min={today}
            onChange={e => onDateChange(e.target.value)}
          />
          {!selectedDate && <span className="date-pick-placeholder">Any date</span>}
          {selectedDate && (
            <button type="button" className="date-pick-clear" aria-label="Show all dates" onClick={() => onDateChange('')}>
              ×
            </button>
          )}
        </div>
        <select
          className="sort-select"
          value={sortBy}
          onChange={e => onSortChange(e.target.value)}
        >
          <option value="date">Sort: Soonest first</option>
          <option value="name">Sort: A–Z</option>
          <option value="category">Sort: Category</option>
        </select>
      </div>

      <div className="cats">
        {categories.map(cat => (
          <button
            key={cat}
            className={`cat-btn${activeCategory === cat ? ' active' : ''}`}
            onClick={() => onCategoryChange(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {subTypes && (
        <div className="cats sub-cats">
          {subTypes.map(t => (
            <button
              key={t}
              className={`cat-btn sub-cat-btn${activeSubType === t ? ' active' : ''}`}
              onClick={() => onSubTypeChange(t)}
            >
              {t === 'All' ? 'All bar nights' : t}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default FilterBar;
