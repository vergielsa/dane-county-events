import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import Header from './components/Header';
import InstallPrompt from './components/InstallPrompt';
import DonateBanner from './components/DonateBanner';
import FilterBar from './components/FilterBar';
import EventGrid from './components/EventGrid';
import Pagination from './components/Pagination';
import DonateModal from './components/DonateModal';
import SubmitEventModal, { SubmitSuccessModal } from './components/SubmitEventModal';
import VenueRequestModal, { VenueRequestSuccessModal } from './components/VenueRequestModal';
import { fetchAllEvents, fetchBarEvents, fetchBarNightsStatus } from './api/localApi';
import './App.css';
// Map view loads only when someone opens it (keeps Leaflet out of the first page load)
const MapView = lazy(() => import('./components/MapView'));

const BASE_CATEGORIES = ['All', 'Music'];
const BAR_NIGHTS = 'Bar Nights';
const PAGE_SIZE = 50;

// First page of events, built into the page by the Netlify edge functions (netlify/edge-functions/home.js and
// event.js). On an event link (/event/...) it also carries `from` (the event's date) and `focusId`: the list starts
// on that day and the page scrolls to the event. Changing any filter returns to the normal list at "/".
// Lets the first screen appear without waiting on the backend; the app still fetches fresh data right after.
const INITIAL = (typeof window !== 'undefined' && window.__INITIAL_EVENTS__
  && Array.isArray(window.__INITIAL_EVENTS__.events)) ? window.__INITIAL_EVENTS__ : null;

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

  const [displayedEvents, setDisplayedEvents] = useState(INITIAL ? INITIAL.events : []);
  const [displayTotal, setDisplayTotal] = useState(INITIAL ? INITIAL.total : 0);
  const [displayTotalPages, setDisplayTotalPages] = useState(INITIAL ? INITIAL.totalPages : 1);

  const [loading, setLoading] = useState(!INITIAL);
  // When the first screen came pre-filled, refresh it quietly (no "Loading events..." flash)
  const quietFirstFetch = useRef(!!INITIAL);
  // List (default) or Map
  const [view, setView] = useState('list');
  // Event links: list starts on the event's day until the visitor changes a filter
  const [startFrom, setStartFrom] = useState(INITIAL && INITIAL.from ? INITIAL.from : '');
  const filtersTouched = useRef(false);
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

  // Any filter change after load leaves the event link and goes back to the normal list
  useEffect(() => {
    if (!filtersTouched.current) { filtersTouched.current = true; return; }
    if (startFrom) {
      setStartFrom('');
      if (window.location.pathname !== '/') window.history.replaceState(null, '', '/');
      document.title = 'Dane County Events – Live Music, Trivia & Karaoke in Madison, WI';
    }
  }, [activeCategory, sortBy, selectedDate, barType, debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Event links: scroll to the event and give it a brief highlight
  useEffect(() => {
    if (!INITIAL || !INITIAL.focusId) return;
    const t = setTimeout(() => {
      const el = [...document.querySelectorAll('[data-event-id]')].find(n => n.getAttribute('data-event-id') === String(INITIAL.focusId));
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('event-focus');
      setTimeout(() => el.classList.remove('event-focus'), 2500);
    }, 300);
    return () => clearTimeout(t);
  }, []);

  const fetchEvents = useCallback(async () => {
    const quiet = quietFirstFetch.current;
    if (quiet) quietFirstFetch.current = false;
    else setLoading(true);
    setErrors([]);

    const range = selectedDate ? { from: selectedDate, to: selectedDate } : (startFrom ? { from: startFrom } : {});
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
    } else {
      // All and Music use /api/events/all (Music includes the music venues, Ticketmaster and community submissions)
      result = await fetchAllEvents({
        page: currentPage,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        sort: sortBy,
        category: activeCategory,
        from: range.from,
        to: range.to,
      });
    }

    // A failed quiet refresh keeps the pre-filled first page instead of blanking it
    if (quiet && !result.events.length) { setLoading(false); return; }
    setDisplayedEvents(result.events);
    setDisplayTotal(result.total);
    setDisplayTotalPages(result.totalPages);
    setLoading(false);
  }, [currentPage, activeCategory, debouncedSearch, sortBy, selectedDate, barType, startFrom]);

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
            <div className="results-row">
            <p className="results-bar">
              <strong>{displayTotal}</strong> event{displayTotal !== 1 ? 's' : ''} in{' '}
              <strong>{activeCategory === 'All' ? 'all categories' : activeCategory === BAR_NIGHTS && barType !== 'All' ? `${BAR_NIGHTS}: ${barType}` : activeCategory}</strong>
              {' '}near Madison, WI
              {selectedDate && <> &middot; <strong>{new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></>}
            </p>
            <div className="view-toggle" role="group" aria-label="View">
              <button type="button" className={`view-btn${view === 'list' ? ' active' : ''}`} onClick={() => setView('list')}>List</button>
              <button type="button" className={`view-btn${view === 'map' ? ' active' : ''}`} onClick={() => setView('map')}>Map</button>
            </div>
            </div>
            {view === 'map' ? (
              <Suspense fallback={<p className="status-msg">Loading map…</p>}>
                <MapView
                  category={activeCategory}
                  type={activeCategory === BAR_NIGHTS ? barType : 'All'}
                  search={debouncedSearch}
                  date={selectedDate}
                  onShowVenue={name => { setSearchQuery(name); setView('list'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                />
              </Suspense>
            ) : (
              <>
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
