import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import InstallPrompt from './components/InstallPrompt';
import DonateBanner from './components/DonateBanner';
import FilterBar from './components/FilterBar';
import EventGrid from './components/EventGrid';
import Pagination from './components/Pagination';
import DonateModal from './components/DonateModal';
import SubmitEventModal, { SubmitSuccessModal } from './components/SubmitEventModal';
import VenueRequestModal, { VenueRequestSuccessModal } from './components/VenueRequestModal';
import { fetchAllEvents, fetchLocalEvents, fetchBarEvents, fetchBarNightsStatus } from './api/localApi';
import './App.css';

const BASE_CATEGORIES = ['All', 'Ticketmaster', 'Bars & Dives', 'Community'];
const BAR_NIGHTS = 'Bar Nights';
const PAGE_SIZE = 50;

function App() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [selectedDate, setSelectedDate] = useState(''); // '' = all dates, else YYYY-MM-DD (Chicago)
  const [currentPage, setCurrentPage] = useState(1);
  // Bar Nights tab only appears when the backend switch (BAR_EVENTS_ENABLED) is on
  const [barNights, setBarNights] = useState({ enabled: false, types: [] });
  const [barType, setBarType] = useState('All');
  const categories = barNights.enabled ? [...BASE_CATEGORIES, BAR_NIGHTS] : BASE_CATEGORIES;

  useEffect(() => {
    fetchBarNightsStatus().then(setBarNights);
  }, []);

  const [showBanner, setShowBanner] = useState(true);
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showVenueRequestModal, setShowVenueRequestModal] = useState(false);
  const [showVenueRequestSuccessModal, setShowVenueRequestSuccessModal] = useState(false);

  const [displayedEvents, setDisplayedEvents] = useState([]);
  const [displayTotal, setDisplayTotal] = useState(0);
  const [displayTotalPages, setDisplayTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  const searchTimer = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(searchTimer.current);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, sortBy, selectedDate, barType]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setErrors([]);

    const range = selectedDate ? { from: selectedDate, to: selectedDate } : {};
    let result;

    if (activeCategory === BAR_NIGHTS) {
      // Bar Nights has its own endpoint, kept separate from the music listings
      result = await fetchBarEvents({
        page: currentPage,
        limit: PAGE_SIZE,
        type: barType,
        search: debouncedSearch,
        sort: sortBy,
        from: range.from,
        to: range.to,
      });
    } else if (activeCategory === 'All' || activeCategory === 'Ticketmaster') {
      // All and Ticketmaster both use /api/events/all (which includes TM events)
      result = await fetchAllEvents({
        page: currentPage,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        sort: sortBy,
        category: activeCategory,
        from: range.from,
        to: range.to,
      });
    } else {
      // Bars & Dives and Community use /api/events/submitted (local only)
      result = await fetchLocalEvents({
        page: currentPage,
        limit: PAGE_SIZE,
        category: activeCategory,
        search: debouncedSearch,
        sort: sortBy,
        from: range.from,
        to: range.to,
      });
    }

    setDisplayedEvents(result.events);
    setDisplayTotal(result.total);
    setDisplayTotalPages(result.totalPages);
    setLoading(false);
  }, [currentPage, activeCategory, debouncedSearch, sortBy, selectedDate, barType]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function handleSubmitSuccess() {
    setShowSubmitModal(false);
    setShowSuccessModal(true);
    fetchEvents();
  }

  function handlePageChange(newPage) {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="app">
      <Header onSubmitClick={() => setShowSubmitModal(true)} onRequestVenue={() => setShowVenueRequestModal(true)} />
      <InstallPrompt />
      {showBanner && (
        <DonateBanner
          onDismiss={() => setShowBanner(false)}
          onDonate={() => setShowDonateModal(true)}
        />
      )}
      {showDonateModal && <DonateModal onClose={() => setShowDonateModal(false)} />}
      {showSubmitModal && (
        <SubmitEventModal
          onClose={() => setShowSubmitModal(false)}
          onSuccess={handleSubmitSuccess}
        />
      )}
      {showSuccessModal && (
        <SubmitSuccessModal onClose={() => setShowSuccessModal(false)} />
      )}
      {showVenueRequestModal && (
        <VenueRequestModal
          onClose={() => setShowVenueRequestModal(false)}
          onSuccess={() => { setShowVenueRequestModal(false); setShowVenueRequestSuccessModal(true); }}
        />
      )}
      {showVenueRequestSuccessModal && (
        <VenueRequestSuccessModal onClose={() => setShowVenueRequestSuccessModal(false)} />
      )}
      <FilterBar
        categories={categories}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        subTypes={activeCategory === BAR_NIGHTS ? ['All', ...barNights.types] : null}
        activeSubType={barType}
        onSubTypeChange={setBarType}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
      />
      <main className="main">
        {loading && <p className="status-msg">Loading events...</p>}
        {!loading && errors.length > 0 && (
          <p className="status-msg error">
            Could not load events.{' '}
            <button onClick={fetchEvents} className="retry-btn">Retry</button>
          </p>
        )}
        {!loading && (
          <>
            <p className="results-bar">
              <strong>{displayTotal}</strong> event{displayTotal !== 1 ? 's' : ''} in{' '}
              <strong>{activeCategory === 'All' ? 'all categories' : activeCategory === BAR_NIGHTS && barType !== 'All' ? `${BAR_NIGHTS}: ${barType}` : activeCategory}</strong>
              {' '}near Madison, WI
              {selectedDate && <> &middot; <strong>{new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></>}
            </p>
            <EventGrid events={displayedEvents} />
            <Pagination
              page={currentPage}
              totalPages={displayTotalPages}
              total={displayTotal}
              pageSize={PAGE_SIZE}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </main>
      <footer className="footer-note">
        Powered by Ticketmaster + Local Venues &bull; Dane County Events &bull; Free to use
      </footer>
    </div>
  );
}

export default App;
