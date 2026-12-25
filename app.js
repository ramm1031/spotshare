// =========================================================
// SpotShare — Interactive Prototype + Optional Supabase Cloud Sync
// Automatically runs in Local Demo Mode (localStorage) until
// you paste your Supabase URL and anonKey in supabase-config.js.
// =========================================================

const SAVED_STORAGE_KEY = "spotshare_saved_ids";
const BOOKINGS_STORAGE_KEY = "spotshare_bookings";
const CUSTOM_SPACES_STORAGE_KEY = "spotshare_custom_spaces";

// Safely read/write JSON arrays in localStorage (used in Local Demo Mode)
function loadStorageJson(key, fallbackValue) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallbackValue;
  } catch {
    return fallbackValue;
  }
}

function saveStorageJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors if private browsing blocks localStorage
  }
}

// =========================================================
// SUPABASE CLIENT SETUP (CLOUD MODE WHEN CONFIGURED)
// =========================================================
const sbConfig = window.SPOTSHARE_SUPABASE || {};
const hasSupabaseConfig =
  Boolean(sbConfig.url && sbConfig.url.trim()) &&
  Boolean(sbConfig.anonKey && sbConfig.anonKey.trim()) &&
  typeof window.supabase !== "undefined";

const supabaseClient = hasSupabaseConfig
  ? window.supabase.createClient(sbConfig.url.trim(), sbConfig.anonKey.trim())
  : null;

const isCloudMode = Boolean(supabaseClient);

// =========================================================
// APPLICATION STATE
// =========================================================
let customSpaces = isCloudMode ? [] : loadStorageJson(CUSTOM_SPACES_STORAGE_KEY, []);
let allSpaces = [...customSpaces, ...SAMPLE_SPACES];

const state = {
  locationQuery: "",
  maxHourlyPrice: 15,
  parkingType: "all",
  coveredOnly: false,
  evOnly: false,
  savedOnly: false,
  rateView: "hourly", // "hourly" or "daily"
  sortBy: "recommended",
  showMap: true,
  selectedSpaceId: null,
  activeModalSpaceId: null,
  lastCreatedBookingId: null,
  savedIds: isCloudMode ? new Set() : new Set(loadStorageJson(SAVED_STORAGE_KEY, [])),
  bookings: isCloudMode ? [] : loadStorageJson(BOOKINGS_STORAGE_KEY, []),
  bookedSlots: [], // Cross-user booked time windows for selected date
  currentUser: null,
  authTab: "signin"
};

// Leaflet map instances
let leafletMap = null;
let leafletMarkersLayer = null;
const usingLeaflet = typeof window.L !== "undefined";

// =========================================================
// DOM REFERENCES
// =========================================================
const navToggle = document.getElementById("nav-toggle");
const siteNav = document.getElementById("site-nav");
const navBookingsCount = document.getElementById("nav-bookings-count");
const modeBadge = document.getElementById("mode-badge");
const authNavBtn = document.getElementById("auth-nav-btn");

const searchForm = document.getElementById("search-form");
const locationInput = document.getElementById("location-input");
const dateInput = document.getElementById("date-input");
const startTimeInput = document.getElementById("start-time-input");
const endTimeInput = document.getElementById("end-time-input");
const quickLocationBtns = document.querySelectorAll(".chip-btn");

const priceRange = document.getElementById("price-range");
const priceRangeValue = document.getElementById("price-range-value");
const typeFilter = document.getElementById("type-filter");
const coveredFilter = document.getElementById("covered-filter");
const evFilter = document.getElementById("ev-filter");
const savedFilter = document.getElementById("saved-filter");
const savedCountEl = document.getElementById("saved-count");
const resetFiltersBtn = document.getElementById("reset-filters");
const sortSelect = document.getElementById("sort-select");
const rateBtns = document.querySelectorAll(".rate-btn");

const toggleMapBtn = document.getElementById("toggle-map-btn");
const fitMapBtn = document.getElementById("fit-map-btn");
const mapPanel = document.getElementById("map-panel");
const mapHeading = document.getElementById("map-heading");
const mapHint = document.getElementById("map-hint");
const leafletMapEl = document.getElementById("leaflet-map");
const fallbackMapCanvas = document.getElementById("map-canvas");
const mapPinsLayer = document.getElementById("map-pins-layer");
const mapSelectionCard = document.getElementById("map-selection-card");

const resultsSummary = document.getElementById("results-summary");
const parkingGrid = document.getElementById("parking-grid");

// My Bookings elements
const bookingsSummary = document.getElementById("bookings-summary");
const clearBookingsBtn = document.getElementById("clear-bookings-btn");
const bookingsList = document.getElementById("bookings-list");

// Host estimator & form elements
const hostRateInput = document.getElementById("host-rate");
const hostHoursInput = document.getElementById("host-hours");
const hostDaysInput = document.getElementById("host-days");
const hostRateVal = document.getElementById("host-rate-val");
const hostHoursVal = document.getElementById("host-hours-val");
const hostDaysVal = document.getElementById("host-days-val");
const estimatedEarningsEl = document.getElementById("estimated-earnings");
const hostForm = document.getElementById("host-form");
const hostFeedback = document.getElementById("host-feedback");
const hostStatListings = document.getElementById("host-stat-listings");
const hostStatBookings = document.getElementById("host-stat-bookings");
const hostStatPayout = document.getElementById("host-stat-payout");
const customListingsBox = document.getElementById("custom-listings-box");
const customListingsList = document.getElementById("custom-listings-list");

// Space Detail & Booking Modal elements
const bookingModal = document.getElementById("booking-modal");
const modalCloseBtn = document.getElementById("modal-close");
const cancelPreviewBtn = document.getElementById("cancel-preview-btn");
const confirmPreviewBtn = document.getElementById("confirm-preview-btn");
const viewLastPassBtn = document.getElementById("view-last-pass-btn");
const modalBanner = document.getElementById("modal-banner");
const modalTitle = document.getElementById("modal-title");
const modalSubtitle = document.getElementById("modal-subtitle");
const modalSaveBtn = document.getElementById("modal-save-btn");
const modalAccessNotes = document.getElementById("modal-access-notes");
const modalSpecs = document.getElementById("modal-specs");
const modalReviews = document.getElementById("modal-reviews");
const modalDetails = document.getElementById("modal-details");
const vehicleNoteInput = document.getElementById("vehicle-note-input");
const modalConflictBox = document.getElementById("modal-conflict-box");
const modalNotice = document.getElementById("modal-notice");
const modalConfirmation = document.getElementById("modal-confirmation");

// Printable Parking Pass Modal elements
const passModal = document.getElementById("pass-modal");
const passModalClose = document.getElementById("pass-modal-close");
const passSpaceTitle = document.getElementById("pass-space-title");
const passSpaceSubtitle = document.getElementById("pass-space-subtitle");
const passCodeEl = document.getElementById("pass-code");
const passDetailsGrid = document.getElementById("pass-details-grid");
const passAccessNotes = document.getElementById("pass-access-notes");
const passStatusPill = document.getElementById("pass-status-pill");
const passPrintBtn = document.getElementById("pass-print-btn");
const passCloseBtn = document.getElementById("pass-close-btn");

// Auth Modal elements
const authModal = document.getElementById("auth-modal");
const authModalClose = document.getElementById("auth-modal-close");
const authModePill = document.getElementById("auth-mode-pill");
const authModalSubtitle = document.getElementById("auth-modal-subtitle");
const authSignedInBox = document.getElementById("auth-signed-in-box");
const authUserEmail = document.getElementById("auth-user-email");
const authSignoutBtn = document.getElementById("auth-signout-btn");
const authFormsWrap = document.getElementById("auth-forms-wrap");
const authTabs = document.querySelectorAll(".auth-tab");
const authForm = document.getElementById("auth-form");
const authEmailInput = document.getElementById("auth-email");
const authPasswordInput = document.getElementById("auth-password");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authFeedback = document.getElementById("auth-feedback");

// =========================================================
// DATA NORMALIZATION & HELPER FUNCTIONS
// =========================================================

/** Safely escapes HTML characters in user-entered text before rendering. */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/** Converts a Supabase `spaces` row (snake_case) to our UI shape (camelCase). */
function normalizeSpaceRow(row) {
  return {
    id: row.id,
    hostId: row.host_id || null,
    title: row.title,
    location: row.location,
    neighborhood: row.neighborhood,
    type: row.type,
    hostKind: row.host_kind || "Homeowner",
    hostName: row.host_name || "SpotShare Host",
    hourlyPrice: Number(row.hourly_price),
    dailyPrice: Number(row.daily_price),
    availableTimes: row.available_times,
    covered: Boolean(row.covered),
    evCharging: Boolean(row.ev_charging),
    rating: Number(row.rating || 5.0),
    reviews: Number(row.reviews || 0),
    vehicleSize: row.vehicle_size || "Standard passenger cars & SUVs",
    accessNotes: row.access_notes || "",
    nearbyLandmark: row.nearby_landmark || row.location,
    lat: Number(row.lat),
    lng: Number(row.lng),
    mapX: 48,
    mapY: 52,
    features: Array.isArray(row.features) ? row.features : [],
    sampleReviews: [
      { author: "Verified Listing", rating: String(row.rating || "5.0"), text: "Synced from Supabase cloud database." }
    ]
  };
}

/** Converts a Supabase `bookings` row to our UI shape. */
function normalizeBookingRow(row) {
  return {
    id: row.id,
    spaceId: row.space_id,
    spaceTitle: row.space_title,
    type: row.type,
    neighborhood: row.neighborhood,
    date: row.booking_date,
    startTime: row.start_time,
    endTime: row.end_time,
    hours: Number(row.hours),
    totalPrice: Number(row.total_price)
  };
}

/** Sets today's date in the search date picker when the page loads. */
function setDefaultDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  dateInput.value = `${year}-${month}-${day}`;
}

/** Converts "HH:MM" into minutes since midnight for easy comparisons. */
function timeToMinutes(timeStr) {
  const [hours, minutes] = String(timeStr || "").split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

/** Returns true if leave time is strictly after arrive time. */
function isValidTimeWindow(startTime, endTime) {
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  return startMin !== null && endMin !== null && endMin > startMin;
}

/** Calculates how many hours the driver selected (minimum 1 hour). */
function getSelectedHours() {
  if (!isValidTimeWindow(startTimeInput.value, endTimeInput.value)) {
    return 4;
  }
  const diffMinutes = timeToMinutes(endTimeInput.value) - timeToMinutes(startTimeInput.value);
  return Math.max(1, Math.round(diffMinutes / 60));
}

/** Checks if a space already has an overlapping booking on the same date. */
function findConflictingBooking(spaceId, date, startTime, endTime) {
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  if (startMin === null || endMin === null || endMin <= startMin) {
    return null;
  }

  // In Cloud Mode we check `bookedSlots` (all drivers); in Demo Mode we check `state.bookings`
  const slotsToCheck = isCloudMode ? state.bookedSlots : state.bookings;

  return (
    slotsToCheck.find((slot) => {
      if (slot.spaceId !== spaceId || slot.date !== date) return false;
      const existingStart = timeToMinutes(slot.startTime);
      const existingEnd = timeToMinutes(slot.endTime);
      if (existingStart === null || existingEnd === null) return false;
      return startMin < existingEnd && existingStart < endMin;
    }) || null
  );
}

/** Calculates subtotal, 10% platform fee, and total for a space & duration. */
function calculateTripPrice(space, hours) {
  const rawTotal = space.hourlyPrice * hours;
  const parkingSubtotal = Math.min(rawTotal, space.dailyPrice);
  const serviceFee = Math.max(1, Math.round(parkingSubtotal * 0.1));
  return {
    parkingSubtotal,
    serviceFee,
    total: parkingSubtotal + serviceFee,
    dailyCapApplied: rawTotal > space.dailyPrice
  };
}

/** Picks realistic coordinates near a neighborhood name when a host adds a listing. */
function getNeighborhoodCoordinates(neighborhood) {
  const lowerHood = neighborhood.toLowerCase();
  if (lowerHood.includes("downtown")) {
    return { lat: 45.5146, lng: -122.6788, mapX: 24, mapY: 46 };
  }
  if (lowerHood.includes("midtown")) {
    return { lat: 45.5228, lng: -122.681, mapX: 58, mapY: 34 };
  }
  if (lowerHood.includes("tech")) {
    return { lat: 45.5282, lng: -122.6635, mapX: 76, mapY: 54 };
  }
  if (lowerHood.includes("westfield") || lowerHood.includes("mall")) {
    return { lat: 45.5186, lng: -122.6735, mapX: 44, mapY: 70 };
  }
  return { lat: 45.5198, lng: -122.6752, mapX: 48, mapY: 52 };
}

/** Returns a simple icon SVG matching the parking type. */
function getTypeIcon(type) {
  if (type === "Home Driveway") {
    return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/></svg>`;
  }
  if (type === "Apartment Garage") {
    return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2m4 0h2M8 11h2m4 0h2M9 21v-5h6v5"/></svg>`;
  }
  if (type === "Office Lot") {
    return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18"/><path d="M5 21V5l7-2v18"/><path d="M12 9h7v12"/><path d="M8 8h1m-1 4h1m6 1h1m-1 4h1"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9l2-5h12l2 5"/><path d="M3 9h18v11H3z"/><path d="M9 20v-6h6v6"/></svg>`;
}

// =========================================================
// SUPABASE CLOUD SYNC FUNCTIONS
// =========================================================

async function loadCloudBookedSlotsForDate(date) {
  if (!isCloudMode || !date) return;
  const { data, error } = await supabaseClient.rpc("get_space_booked_slots", {
    p_date: date
  });
  if (!error && Array.isArray(data)) {
    state.bookedSlots = data.map((row) => ({
      spaceId: row.space_id,
      date: row.booking_date,
      startTime: row.start_time,
      endTime: row.end_time
    }));
  }
}

async function refreshCloudData({ shouldFitBounds = false } = {}) {
  if (!isCloudMode) return;

  // 1. Load public parking spaces from Supabase
  const { data: spacesData, error: spacesError } = await supabaseClient
    .from("spaces")
    .select("*")
    .order("created_at", { ascending: false });

  if (!spacesError && Array.isArray(spacesData) && spacesData.length > 0) {
    allSpaces = spacesData.map(normalizeSpaceRow);
  } else {
    allSpaces = [...SAMPLE_SPACES];
  }

  // 2. Load cross-user booked slots for conflict checking
  await loadCloudBookedSlotsForDate(dateInput.value);

  // 3. Load signed-in user's bookings, favorites, and host listings
  if (state.currentUser) {
    const userId = state.currentUser.id;
    customSpaces = allSpaces.filter((s) => s.hostId === userId);

    const [bookingsRes, favRes] = await Promise.all([
      supabaseClient
        .from("bookings")
        .select("*")
        .eq("driver_id", userId)
        .order("created_at", { ascending: false }),
      supabaseClient.from("favorites").select("space_id").eq("user_id", userId)
    ]);

    state.bookings =
      !bookingsRes.error && Array.isArray(bookingsRes.data)
        ? bookingsRes.data.map(normalizeBookingRow)
        : [];

    state.savedIds =
      !favRes.error && Array.isArray(favRes.data)
        ? new Set(favRes.data.map((row) => row.space_id))
        : new Set();
  } else {
    customSpaces = [];
    state.bookings = [];
    state.savedIds = new Set();
  }

  renderAll({ shouldFitBounds });
}

// =========================================================
// MAP INITIALIZATION & RENDERING
// =========================================================

function initMap() {
  if (!usingLeaflet) {
    leafletMapEl.hidden = true;
    fallbackMapCanvas.hidden = false;
    fitMapBtn.hidden = true;
    mapHeading.textContent = "Neighborhood Map (Offline Preview)";
    mapHint.textContent = "Connect to the internet for live OpenStreetMap street tiles";
    return;
  }

  leafletMapEl.hidden = false;
  fallbackMapCanvas.hidden = true;

  leafletMap = L.map("leaflet-map", {
    scrollWheelZoom: false
  }).setView([45.52, -122.675], 14);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(leafletMap);

  leafletMarkersLayer = L.layerGroup().addTo(leafletMap);
}

function fitMapToSpaces(spaces) {
  if (!leafletMap || spaces.length === 0) return;

  const points = spaces
    .filter((s) => typeof s.lat === "number" && typeof s.lng === "number")
    .map((s) => [s.lat, s.lng]);

  if (points.length === 1) {
    leafletMap.setView(points[0], 15, { animate: true });
  } else if (points.length > 1) {
    leafletMap.fitBounds(points, { padding: [36, 36], maxZoom: 15 });
  }
}

async function toggleSaveSpace(spaceId) {
  if (isCloudMode && !state.currentUser) {
    openAuthModal("Sign in to save favorite spaces to your account.");
    return;
  }

  const alreadySaved = state.savedIds.has(spaceId);

  if (isCloudMode && state.currentUser) {
    if (alreadySaved) {
      const { error } = await supabaseClient
        .from("favorites")
        .delete()
        .eq("user_id", state.currentUser.id)
        .eq("space_id", spaceId);
      if (error) return;
      state.savedIds.delete(spaceId);
    } else {
      const { error } = await supabaseClient.from("favorites").insert({
        user_id: state.currentUser.id,
        space_id: spaceId
      });
      if (error) return;
      state.savedIds.add(spaceId);
    }
    renderAll();
    return;
  }

  if (alreadySaved) {
    state.savedIds.delete(spaceId);
  } else {
    state.savedIds.add(spaceId);
  }
  saveStorageJson(SAVED_STORAGE_KEY, [...state.savedIds]);
  renderAll();
}

function updateModeAndAuthUI() {
  if (isCloudMode) {
    modeBadge.textContent = "Cloud Connected";
    modeBadge.classList.add("is-cloud");
    authModePill.textContent = "Supabase Cloud Mode";

    if (state.currentUser) {
      const shortEmail = state.currentUser.email.split("@")[0];
      authNavBtn.textContent = shortEmail;
      authUserEmail.textContent = state.currentUser.email;
      authModalSubtitle.textContent = "Signed in with Supabase Authentication.";
      authSignedInBox.hidden = false;
      authFormsWrap.hidden = true;
    } else {
      authNavBtn.textContent = "Sign in";
      authModalSubtitle.textContent = "Sign in or create an account to save bookings & publish spaces.";
      authSignedInBox.hidden = true;
      authFormsWrap.hidden = false;
    }
    modalNotice.textContent = state.currentUser
      ? "Cloud Connected — reservations save to your Supabase account (no real payment charged yet)."
      : "Cloud Connected — sign in to save your reservation to Supabase.";
  } else {
    modeBadge.textContent = "Local Demo";
    modeBadge.classList.remove("is-cloud");
    authNavBtn.textContent = "Account";
    authModePill.textContent = "Local Demo Mode";
    authModalSubtitle.innerHTML =
      "Add your Supabase URL &amp; anon key in <code>supabase-config.js</code> to enable cloud sign-in.";
    authSignedInBox.hidden = true;
    authFormsWrap.hidden = false;
    modalNotice.textContent =
      "Local Demo Mode — bookings stay in this browser with no real payments yet.";
  }
}

function updateCounters() {
  savedCountEl.textContent = String(state.savedIds.size);
  navBookingsCount.textContent = String(state.bookings.length);
}

function getFilteredSpaces() {
  const query = state.locationQuery.trim().toLowerCase();

  const filtered = allSpaces.filter((space) => {
    if (space.paused) return false;

    const matchesLocation =
      query === "" ||
      space.title.toLowerCase().includes(query) ||
      space.location.toLowerCase().includes(query) ||
      space.neighborhood.toLowerCase().includes(query);

    const matchesPrice = space.hourlyPrice <= state.maxHourlyPrice;
    const matchesType = state.parkingType === "all" || space.type === state.parkingType;
    const matchesCovered = !state.coveredOnly || space.covered;
    const matchesEv = !state.evOnly || space.evCharging;
    const matchesSaved = !state.savedOnly || state.savedIds.has(space.id);

    return (
      matchesLocation &&
      matchesPrice &&
      matchesType &&
      matchesCovered &&
      matchesEv &&
      matchesSaved
    );
  });

  if (state.sortBy === "price-asc") {
    filtered.sort((a, b) => a.hourlyPrice - b.hourlyPrice);
  } else if (state.sortBy === "rating-desc") {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  return filtered;
}

function selectSpaceOnMap(spaceId, { scrollToCard = false, panMap = true } = {}) {
  state.selectedSpaceId = spaceId;
  renderAll({ shouldFitBounds: false });

  const space = allSpaces.find((item) => item.id === spaceId);
  if (panMap && leafletMap && space && typeof space.lat === "number") {
    leafletMap.panTo([space.lat, space.lng], { animate: true });
  }

  if (scrollToCard) {
    const matchingCard = parkingGrid.querySelector(
      `.parking-card[data-space-id="${CSS.escape(spaceId)}"]`
    );
    if (matchingCard) {
      matchingCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
}

function renderMap(spaces, { shouldFitBounds = false } = {}) {
  const selectedSpace = spaces.find((s) => s.id === state.selectedSpaceId) || null;
  if (!selectedSpace) {
    state.selectedSpaceId = null;
  }

  if (usingLeaflet && leafletMap && leafletMarkersLayer) {
    leafletMarkersLayer.clearLayers();

    spaces.forEach((space) => {
      if (typeof space.lat !== "number" || typeof space.lng !== "number") return;

      const isSelected = space.id === state.selectedSpaceId;
      const pinLabel =
        state.rateView === "hourly" ? `$${space.hourlyPrice}` : `$${space.dailyPrice}/d`;

      const icon = L.divIcon({
        className: "leaflet-price-marker",
        html: `<span class="leaflet-price-pill ${space.evCharging ? "is-ev" : ""} ${
          isSelected ? "is-active" : ""
        }">${pinLabel}</span>`,
        iconSize: [52, 28],
        iconAnchor: [26, 14]
      });

      const marker = L.marker([space.lat, space.lng], {
        icon,
        zIndexOffset: isSelected ? 500 : 0
      });

      marker.on("click", () => {
        selectSpaceOnMap(space.id, { scrollToCard: true, panMap: true });
      });

      marker.addTo(leafletMarkersLayer);
    });

    if (shouldFitBounds) {
      fitMapToSpaces(spaces);
    }
  } else {
    if (spaces.length === 0) {
      mapPinsLayer.innerHTML = "";
    } else {
      mapPinsLayer.innerHTML = spaces
        .map((space) => {
          const isSelected = space.id === state.selectedSpaceId;
          const pinLabel =
            state.rateView === "hourly" ? `$${space.hourlyPrice}` : `$${space.dailyPrice}/d`;

          return `
            <button
              type="button"
              class="map-pin ${space.evCharging ? "is-ev" : ""} ${isSelected ? "is-active" : ""}"
              style="left: ${space.mapX}%; top: ${space.mapY}%;"
              data-space-id="${escapeHtml(space.id)}"
              aria-label="${escapeHtml(space.title)} — ${pinLabel}"
            >
              ${pinLabel}
            </button>
          `;
        })
        .join("");
    }
  }

  if (spaces.length === 0) {
    mapSelectionCard.innerHTML = `
      <p class="map-selection-empty">No pins match the current filters.</p>
    `;
    return;
  }

  if (!selectedSpace) {
    mapSelectionCard.innerHTML = `
      <p class="map-selection-empty">
        Click any price pin on the map, or click <strong>Pin</strong> / <strong>View details</strong> on any space card.
      </p>
    `;
    return;
  }

  const hours = getSelectedHours();
  const estTotal = Math.min(selectedSpace.hourlyPrice * hours, selectedSpace.dailyPrice);

  mapSelectionCard.innerHTML = `
    <div class="map-selection-inner">
      <div class="map-selection-info">
        <h4>${escapeHtml(selectedSpace.title)}</h4>
        <p>${escapeHtml(selectedSpace.type)} • ${escapeHtml(selectedSpace.location)} • Est. $${estTotal} (${hours} hrs)</p>
      </div>
      <div class="map-selection-actions">
        <button
          type="button"
          class="btn btn-primary btn-sm open-detail-from-map"
          data-space-id="${escapeHtml(selectedSpace.id)}"
        >
          View space details
        </button>
      </div>
    </div>
  `;
}

function renderSpaces(spaces) {
  const hours = getSelectedHours();
  const selectedDate = dateInput.value;
  const locationLabel = state.locationQuery.trim()
    ? ` matching "${state.locationQuery.trim()}"`
    : "";

  resultsSummary.textContent = `Showing ${spaces.length} ${
    spaces.length === 1 ? "space" : "spaces"
  }${locationLabel} • ${hours}-hour window (${startTimeInput.value}–${endTimeInput.value})`;

  if (spaces.length === 0) {
    parkingGrid.innerHTML = `
      <div class="empty-state">
        <h3>No sample spaces match those filters</h3>
        <p>Try raising the max hourly price, clearing your location search, or resetting filters.</p>
        <button type="button" class="btn btn-primary" id="empty-reset-btn">Show all spaces</button>
      </div>
    `;
    document.getElementById("empty-reset-btn").addEventListener("click", resetAllFilters);
    return;
  }

  parkingGrid.innerHTML = spaces
    .map((space) => {
      const displayPrice =
        state.rateView === "hourly"
          ? `$${space.hourlyPrice}<span class="price-unit">/hr</span>`
          : `$${space.dailyPrice}<span class="price-unit">/day</span>`;

      const estimatedTripCost = Math.min(space.hourlyPrice * hours, space.dailyPrice);
      const secondaryPriceText =
        state.rateView === "hourly"
          ? `$${space.dailyPrice}/day • Est. $${estimatedTripCost} for ${hours} hrs`
          : `$${space.hourlyPrice}/hr • Est. $${estimatedTripCost} for ${hours} hrs`;

      const isSaved = state.savedIds.has(space.id);
      const isSelected = space.id === state.selectedSpaceId;
      const conflict = findConflictingBooking(
        space.id,
        selectedDate,
        startTimeInput.value,
        endTimeInput.value
      );

      const tagsHtml = space.features
        .map((feature) => {
          const isHighlight =
            feature.toLowerCase().includes("covered") ||
            feature.toLowerCase().includes("ev");
          return `<li class="feature-tag ${isHighlight ? "highlight" : ""}">${escapeHtml(feature)}</li>`;
        })
        .join("");

      return `
        <article class="parking-card ${isSelected ? "is-selected" : ""}" data-space-id="${escapeHtml(space.id)}">
          <div class="card-visual" data-type="${escapeHtml(space.type)}">
            <div class="card-visual-top">
              <span class="type-badge">${escapeHtml(space.type)}</span>
              <div class="card-visual-badges">
                <span class="rating-badge">★ ${space.rating.toFixed(1)} (${space.reviews})</span>
                <button
                  type="button"
                  class="card-save-btn ${isSaved ? "is-saved" : ""}"
                  data-save-id="${escapeHtml(space.id)}"
                  aria-label="${isSaved ? "Remove from saved spaces" : "Save space"}"
                  title="${isSaved ? "Saved" : "Save space"}"
                >
                  ${isSaved ? "♥" : "♡"}
                </button>
              </div>
            </div>
            <div class="card-illustration">
              <span>Hosted by ${escapeHtml(space.hostKind)}</span>
              ${getTypeIcon(space.type)}
            </div>
          </div>

          <div class="card-body">
            <div>
              <h3 class="card-title">${escapeHtml(space.title)}</h3>
              <p class="card-location">${escapeHtml(space.location)}</p>
            </div>

            <p class="card-hours"><strong>Available:</strong> ${escapeHtml(space.availableTimes)}</p>

            ${
              conflict
                ? `<div class="conflict-badge">Booked ${escapeHtml(conflict.startTime)}–${escapeHtml(
                    conflict.endTime
                  )} on ${escapeHtml(conflict.date)}</div>`
                : ""
            }

            <ul class="feature-list">
              ${tagsHtml}
            </ul>

            <div class="card-footer">
              <div>
                <span class="price-main">${displayPrice}</span>
                <span class="price-sub">${secondaryPriceText}</span>
              </div>
              <div class="card-actions-group">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm locate-on-map-btn"
                  data-space-id="${escapeHtml(space.id)}"
                  title="Highlight this space on the map"
                >
                  Pin
                </button>
                <button
                  type="button"
                  class="btn btn-primary btn-sm preview-booking-btn"
                  data-space-id="${escapeHtml(space.id)}"
                >
                  View details
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderBookings() {
  const count = state.bookings.length;
  clearBookingsBtn.hidden = isCloudMode || count === 0;

  if (isCloudMode && !state.currentUser) {
    bookingsSummary.textContent = "Sign in to view and manage your Supabase reservations.";
    bookingsList.innerHTML = `
      <div class="bookings-empty">
        <p>You are in <strong>Cloud Connected</strong> mode.</p>
        <button type="button" class="btn btn-primary btn-sm" id="bookings-signin-cta">
          Sign in to view your bookings
        </button>
      </div>
    `;
    document
      .getElementById("bookings-signin-cta")
      .addEventListener("click", () => openAuthModal("Sign in to view your reservations."));
    return;
  }

  if (count === 0) {
    bookingsSummary.textContent =
      "No reservations yet. Select any space above and click View details → Simulate reservation.";
    bookingsList.innerHTML = `
      <div class="bookings-empty">
        Your reservations will appear here${
          isCloudMode ? " and sync with your Supabase account." : " and stay saved in this browser."
        }
      </div>
    `;
    return;
  }

  bookingsSummary.textContent = `You have ${count} ${
    count === 1 ? "reservation" : "reservations"
  }${isCloudMode ? " synced with Supabase." : " saved locally."}`;

  bookingsList.innerHTML = state.bookings
    .map(
      (booking) => `
      <article class="booking-item">
        <div class="booking-item-top">
          <div>
            <h3>${escapeHtml(booking.spaceTitle)}</h3>
            <p>${escapeHtml(booking.type)} • ${escapeHtml(booking.neighborhood)}</p>
            <p><strong>${escapeHtml(booking.date)}</strong> • ${escapeHtml(booking.startTime)} – ${escapeHtml(
        booking.endTime
      )} (${booking.hours} hrs)${booking.vehicleNote ? ` • ${escapeHtml(booking.vehicleNote)}` : ""}</p>
          </div>
          <span class="booking-price-pill">$${booking.totalPrice}</span>
        </div>

        <div class="booking-item-actions">
          <button
            type="button"
            class="btn btn-primary btn-sm open-pass-btn"
            data-booking-id="${escapeHtml(booking.id)}"
          >
            Parking pass
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm view-booked-space-btn"
            data-space-id="${escapeHtml(booking.spaceId)}"
          >
            View space
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm cancel-booking-btn"
            data-booking-id="${escapeHtml(booking.id)}"
          >
            Cancel booking
          </button>
        </div>
      </article>
    `
    )
    .join("");
}

function renderHostDashboard() {
  const customIds = new Set(customSpaces.map((item) => item.id));
  const bookingsOnHostSpaces = state.bookings.filter((b) => customIds.has(b.spaceId));
  const gross = bookingsOnHostSpaces.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
  const netPayout = Math.round(gross * 0.9);

  hostStatListings.textContent = String(customSpaces.length);
  hostStatBookings.textContent = String(bookingsOnHostSpaces.length);
  hostStatPayout.textContent = `$${netPayout}`;
}

function renderCustomListings() {
  renderHostDashboard();

  if (customSpaces.length === 0) {
    customListingsBox.hidden = true;
    customListingsList.innerHTML = "";
    return;
  }

  customListingsBox.hidden = false;
  customListingsList.innerHTML = customSpaces
    .map(
      (space) => `
      <div class="custom-listing-row ${space.paused ? "is-paused" : ""}">
        <div>
          <strong>${escapeHtml(space.title)} ${space.paused ? "(Paused)" : ""}</strong>
          <span>${escapeHtml(space.neighborhood)} • $${space.hourlyPrice}/hr</span>
        </div>
        <div class="custom-listing-actions">
          ${
            !isCloudMode
              ? `<button
                  type="button"
                  class="btn btn-ghost btn-sm toggle-pause-space-btn"
                  data-space-id="${escapeHtml(space.id)}"
                >
                  ${space.paused ? "Resume" : "Pause"}
                </button>`
              : ""
          }
          <button
            type="button"
            class="btn btn-ghost btn-sm remove-custom-space-btn"
            data-space-id="${escapeHtml(space.id)}"
          >
            Remove
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

function renderAll({ shouldFitBounds = false } = {}) {
  const filtered = getFilteredSpaces();
  updateModeAndAuthUI();
  updateCounters();
  renderMap(filtered, { shouldFitBounds });
  renderSpaces(filtered);
  renderBookings();
  renderCustomListings();

  if (state.activeModalSpaceId && !bookingModal.hidden) {
    syncModalState(state.activeModalSpaceId);
  }
}

function resetAllFilters() {
  state.locationQuery = "";
  state.maxHourlyPrice = 15;
  state.parkingType = "all";
  state.coveredOnly = false;
  state.evOnly = false;
  state.savedOnly = false;
  state.sortBy = "recommended";
  state.selectedSpaceId = null;

  locationInput.value = "";
  priceRange.value = "15";
  priceRangeValue.textContent = "$15/hr";
  typeFilter.value = "all";
  coveredFilter.checked = false;
  evFilter.checked = false;
  savedFilter.checked = false;
  sortSelect.value = "recommended";

  renderAll({ shouldFitBounds: true });
}

function updateHostEstimator() {
  const rate = Number(hostRateInput.value);
  const hours = Number(hostHoursInput.value);
  const days = Number(hostDaysInput.value);
  const monthly = rate * hours * days;

  hostRateVal.textContent = `$${rate}/hr`;
  hostHoursVal.textContent = `${hours} hrs`;
  hostDaysVal.textContent = `${days} days`;
  estimatedEarningsEl.textContent = `$${monthly.toLocaleString()} / month`;
}

function syncModalSaveButton(spaceId) {
  const isSaved = state.savedIds.has(spaceId);
  modalSaveBtn.classList.toggle("is-saved", isSaved);
  modalSaveBtn.textContent = isSaved ? "♥ Saved" : "♡ Save space";
}

function syncModalState(spaceId) {
  syncModalSaveButton(spaceId);
  const validWindow = isValidTimeWindow(startTimeInput.value, endTimeInput.value);
  const conflict = findConflictingBooking(
    spaceId,
    dateInput.value,
    startTimeInput.value,
    endTimeInput.value
  );

  if (!validWindow) {
    modalConflictBox.hidden = false;
    modalConflictBox.textContent =
      "Your Leave time must be after your Arrive time. Adjust the search time fields to continue.";
    confirmPreviewBtn.disabled = true;
    confirmPreviewBtn.textContent = "Choose a valid time";
  } else if (conflict) {
    modalConflictBox.hidden = false;
    modalConflictBox.textContent = `Time conflict: this spot already has a booking on ${conflict.date} from ${conflict.startTime} to ${conflict.endTime}. Pick a different time or cancel yours in "My bookings".`;
    confirmPreviewBtn.disabled = true;
    confirmPreviewBtn.textContent = "Time slot already booked";
  } else {
    modalConflictBox.hidden = true;
    modalConflictBox.textContent = "";
    confirmPreviewBtn.disabled = false;
    confirmPreviewBtn.textContent = isCloudMode
      ? state.currentUser
        ? "Confirm cloud booking"
        : "Sign in to book"
      : "Simulate reservation";
  }
}

function openSpaceDetailModal(spaceId) {
  const space = allSpaces.find((item) => item.id === spaceId);
  if (!space) return;

  state.activeModalSpaceId = spaceId;
  state.selectedSpaceId = spaceId;

  const hours = getSelectedHours();
  const pricing = calculateTripPrice(space, hours);
  const selectedDate = dateInput.value || "Selected day";

  modalBanner.setAttribute("data-type", space.type);
  modalBanner.innerHTML = `
    <div>
      <span class="type-badge">${escapeHtml(space.type)}</span>
      <span class="rating-badge">★ ${space.rating.toFixed(1)} (${space.reviews} reviews)</span>
    </div>
    ${getTypeIcon(space.type)}
  `;

  modalTitle.textContent = space.title;
  modalSubtitle.textContent = `${space.location} • Hosted by ${space.hostName || space.hostKind}`;
  modalAccessNotes.textContent =
    space.accessNotes || "Host will share exact arrival instructions upon reservation.";

  modalSpecs.innerHTML = `
    <li><strong>Vehicle fit:</strong> ${escapeHtml(space.vehicleSize || "Standard passenger vehicles")}</li>
    <li><strong>Nearby:</strong> ${escapeHtml(space.nearbyLandmark || space.location)}</li>
    <li><strong>Covered:</strong> ${space.covered ? "Yes (weather protected)" : "Open-air"}</li>
    <li><strong>EV Charging:</strong> ${space.evCharging ? "Yes (on-site charger)" : "Not included"}</li>
  `;

  const reviews = space.sampleReviews || [
    { author: "Demo Driver", rating: "5.0", text: "Added via host preview form for this session." }
  ];

  modalReviews.innerHTML = reviews
    .map(
      (rev) => `
      <div class="review-item">
        <div class="review-item-head">
          <span>${escapeHtml(rev.author)}</span>
          <span>★ ${escapeHtml(rev.rating)}</span>
        </div>
        <p>${escapeHtml(rev.text)}</p>
      </div>
    `
    )
    .join("");

  modalDetails.innerHTML = `
    <div><strong>Date &amp; time:</strong> ${escapeHtml(selectedDate)}, ${startTimeInput.value} – ${endTimeInput.value} (${hours} hrs)</div>
    <div><strong>Schedule:</strong> ${escapeHtml(space.availableTimes)}</div>
    <div><strong>Parking subtotal:</strong> $${pricing.parkingSubtotal} ${pricing.dailyCapApplied ? "(daily max cap applied)" : ""}</div>
    <div><strong>Est. platform fee (10%):</strong> $${pricing.serviceFee}</div>
    <div><strong>Estimated total:</strong> <strong>$${pricing.total}</strong></div>
  `;

  modalConfirmation.textContent = "";
  viewLastPassBtn.hidden = true;
  vehicleNoteInput.value = "";
  syncModalState(spaceId);
  renderAll({ shouldFitBounds: false });
  bookingModal.hidden = false;
}

function closeSpaceDetailModal() {
  bookingModal.hidden = true;
  state.activeModalSpaceId = null;
}

function openParkingPassModal(bookingId) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) return;

  const space = allSpaces.find((item) => item.id === booking.spaceId);
  const shortCode = `SS-${String(booking.id).slice(-4).toUpperCase()}`;

  passSpaceTitle.textContent = booking.spaceTitle;
  passSpaceSubtitle.textContent = `${booking.type} • ${booking.neighborhood}`;
  passCodeEl.textContent = shortCode;
  passStatusPill.textContent = isCloudMode ? "Cloud Confirmed" : "Demo Confirmed";

  passDetailsGrid.innerHTML = `
    <div><strong>Date:</strong> ${escapeHtml(booking.date)}</div>
    <div><strong>Window:</strong> ${escapeHtml(booking.startTime)} – ${escapeHtml(booking.endTime)} (${booking.hours} hrs)</div>
    <div><strong>Total paid (demo):</strong> $${booking.totalPrice}</div>
    <div><strong>Vehicle:</strong> ${escapeHtml(booking.vehicleNote || "Standard passenger car")}</div>
  `;

  passAccessNotes.textContent =
    space?.accessNotes || "Follow host signage upon arrival at the reserved spot.";

  passModal.hidden = false;
}

function closeParkingPassModal() {
  passModal.hidden = true;
}

// =========================================================
// AUTH MODAL HELPERS
// =========================================================

function openAuthModal(message = "", isError = false) {
  authFeedback.textContent = message;
  authFeedback.classList.toggle("is-error", isError);
  updateModeAndAuthUI();
  authModal.hidden = false;
}

function closeAuthModal() {
  authModal.hidden = true;
}

function setAuthTab(tabName) {
  state.authTab = tabName;
  authTabs.forEach((tab) => {
    const active = tab.dataset.authTab === tabName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  authSubmitBtn.textContent = tabName === "signup" ? "Create account" : "Sign in";
  authFeedback.textContent = "";
  authFeedback.classList.remove("is-error");
}

// =========================================================
// EVENT LISTENERS
// =========================================================

navToggle.addEventListener("click", () => {
  const isOpen = siteNav.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

siteNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    siteNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

authNavBtn.addEventListener("click", () => {
  siteNav.classList.remove("open");
  navToggle.setAttribute("aria-expanded", "false");
  openAuthModal();
});

authModalClose.addEventListener("click", closeAuthModal);
authModal.addEventListener("click", (event) => {
  if (event.target === authModal) closeAuthModal();
});

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthTab(tab.dataset.authTab));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isCloudMode) {
    authFeedback.classList.add("is-error");
    authFeedback.textContent =
      "SpotShare is currently in Local Demo Mode. Follow SUPABASE_SETUP.md and paste your keys into supabase-config.js to sign in.";
    return;
  }

  const email = authEmailInput.value.trim();
  const password = authPasswordInput.value;
  authSubmitBtn.disabled = true;
  authFeedback.classList.remove("is-error");
  authFeedback.textContent =
    state.authTab === "signup" ? "Creating account..." : "Signing in...";

  try {
    const result =
      state.authTab === "signup"
        ? await supabaseClient.auth.signUp({ email, password })
        : await supabaseClient.auth.signInWithPassword({ email, password });

    if (result.error) {
      authFeedback.classList.add("is-error");
      authFeedback.textContent = result.error.message;
      return;
    }

    if (state.authTab === "signup" && !result.data.session) {
      authFeedback.textContent =
        "Account created! Check your email inbox to confirm your address, then sign in.";
      return;
    }

    state.currentUser = result.data.user || result.data.session?.user || null;
    authForm.reset();
    await refreshCloudData({ shouldFitBounds: false });
    closeAuthModal();
  } finally {
    authSubmitBtn.disabled = false;
  }
});

authSignoutBtn.addEventListener("click", async () => {
  if (!isCloudMode) return;
  await supabaseClient.auth.signOut();
  state.currentUser = null;
  await refreshCloudData({ shouldFitBounds: false });
  closeAuthModal();
});

// Hero search submit -> filter & scroll smoothly to results
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  state.locationQuery = locationInput.value;
  renderAll({ shouldFitBounds: true });
  document.getElementById("search-results").scrollIntoView({ behavior: "smooth" });
});

quickLocationBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const loc = btn.dataset.location || "";
    locationInput.value = loc;
    state.locationQuery = loc;
    renderAll({ shouldFitBounds: true });
    document.getElementById("search-results").scrollIntoView({ behavior: "smooth" });
  });
});

dateInput.addEventListener("change", async () => {
  if (isCloudMode) {
    await loadCloudBookedSlotsForDate(dateInput.value);
  }
  renderAll({ shouldFitBounds: false });
});

[startTimeInput, endTimeInput].forEach((input) => {
  input.addEventListener("change", () => renderAll({ shouldFitBounds: false }));
});

toggleMapBtn.addEventListener("click", () => {
  state.showMap = !state.showMap;
  mapPanel.hidden = !state.showMap;
  toggleMapBtn.setAttribute("aria-pressed", String(state.showMap));
  toggleMapBtn.textContent = state.showMap ? "Hide map" : "Show map";

  if (state.showMap && leafletMap) {
    setTimeout(() => {
      leafletMap.invalidateSize();
      fitMapToSpaces(getFilteredSpaces());
    }, 50);
  }
});

fitMapBtn.addEventListener("click", () => {
  fitMapToSpaces(getFilteredSpaces());
});

mapPinsLayer.addEventListener("click", (event) => {
  const pin = event.target.closest(".map-pin");
  if (!pin) return;
  selectSpaceOnMap(pin.dataset.spaceId, { scrollToCard: true, panMap: false });
});

mapSelectionCard.addEventListener("click", (event) => {
  const btn = event.target.closest(".open-detail-from-map");
  if (!btn) return;
  openSpaceDetailModal(btn.dataset.spaceId);
});

priceRange.addEventListener("input", () => {
  state.maxHourlyPrice = Number(priceRange.value);
  priceRangeValue.textContent = `$${state.maxHourlyPrice}/hr`;
  renderAll({ shouldFitBounds: true });
});

typeFilter.addEventListener("change", () => {
  state.parkingType = typeFilter.value;
  renderAll({ shouldFitBounds: true });
});

coveredFilter.addEventListener("change", () => {
  state.coveredOnly = coveredFilter.checked;
  renderAll({ shouldFitBounds: true });
});

evFilter.addEventListener("change", () => {
  state.evOnly = evFilter.checked;
  renderAll({ shouldFitBounds: true });
});

savedFilter.addEventListener("change", () => {
  state.savedOnly = savedFilter.checked;
  renderAll({ shouldFitBounds: true });
});

sortSelect.addEventListener("change", () => {
  state.sortBy = sortSelect.value;
  renderAll({ shouldFitBounds: false });
});

rateBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    rateBtns.forEach((item) => item.classList.remove("active"));
    btn.classList.add("active");
    state.rateView = btn.dataset.rate;
    renderAll({ shouldFitBounds: false });
  });
});

resetFiltersBtn.addEventListener("click", resetAllFilters);

parkingGrid.addEventListener("click", (event) => {
  const saveBtn = event.target.closest(".card-save-btn");
  if (saveBtn) {
    toggleSaveSpace(saveBtn.dataset.saveId);
    return;
  }

  const locateBtn = event.target.closest(".locate-on-map-btn");
  if (locateBtn) {
    if (!state.showMap) {
      state.showMap = true;
      mapPanel.hidden = false;
      toggleMapBtn.setAttribute("aria-pressed", "true");
      toggleMapBtn.textContent = "Hide map";
      if (leafletMap) leafletMap.invalidateSize();
    }
    selectSpaceOnMap(locateBtn.dataset.spaceId, { scrollToCard: false, panMap: true });
    mapPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }

  const detailBtn = event.target.closest(".preview-booking-btn");
  if (detailBtn) {
    openSpaceDetailModal(detailBtn.dataset.spaceId);
  }
});

modalCloseBtn.addEventListener("click", closeSpaceDetailModal);
cancelPreviewBtn.addEventListener("click", closeSpaceDetailModal);
modalSaveBtn.addEventListener("click", () => {
  if (state.activeModalSpaceId) {
    toggleSaveSpace(state.activeModalSpaceId);
  }
});

bookingModal.addEventListener("click", (event) => {
  if (event.target === bookingModal) closeSpaceDetailModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!passModal.hidden) closeParkingPassModal();
    if (!bookingModal.hidden) closeSpaceDetailModal();
    if (!authModal.hidden) closeAuthModal();
  }
});

passModalClose.addEventListener("click", closeParkingPassModal);
passCloseBtn.addEventListener("click", closeParkingPassModal);
passModal.addEventListener("click", (event) => {
  if (event.target === passModal) closeParkingPassModal();
});
passPrintBtn.addEventListener("click", () => window.print());

viewLastPassBtn.addEventListener("click", () => {
  if (!state.lastCreatedBookingId) return;
  closeSpaceDetailModal();
  openParkingPassModal(state.lastCreatedBookingId);
});

confirmPreviewBtn.addEventListener("click", async () => {
  const space = allSpaces.find((item) => item.id === state.activeModalSpaceId);
  if (!space) return;

  if (isCloudMode && !state.currentUser) {
    closeSpaceDetailModal();
    openAuthModal("Sign in or create an account to confirm this cloud booking.");
    return;
  }

  const selectedDate = dateInput.value;
  const startTime = startTimeInput.value;
  const endTime = endTimeInput.value;

  if (!isValidTimeWindow(startTime, endTime)) {
    syncModalState(space.id);
    return;
  }

  if (isCloudMode) {
    await loadCloudBookedSlotsForDate(selectedDate);
  }

  const conflict = findConflictingBooking(space.id, selectedDate, startTime, endTime);
  if (conflict) {
    syncModalState(space.id);
    return;
  }

  const hours = getSelectedHours();
  const pricing = calculateTripPrice(space, hours);
  const vehicleNote = vehicleNoteInput.value.trim();

  if (isCloudMode && state.currentUser) {
    confirmPreviewBtn.disabled = true;
    confirmPreviewBtn.textContent = "Saving booking...";

    const { data: insertedRows, error } = await supabaseClient
      .from("bookings")
      .insert({
        space_id: space.id,
        driver_id: state.currentUser.id,
        space_title: space.title,
        type: space.type,
        neighborhood: space.neighborhood,
        booking_date: selectedDate,
        start_time: startTime,
        end_time: endTime,
        hours,
        total_price: pricing.total
      })
      .select();

    if (error) {
      modalConfirmation.textContent = `Could not save booking: ${error.message}`;
      syncModalState(space.id);
      return;
    }

    await refreshCloudData({ shouldFitBounds: false });
    const createdId = insertedRows?.[0]?.id || state.bookings[0]?.id || null;
    if (createdId && vehicleNote) {
      const target = state.bookings.find((b) => b.id === createdId);
      if (target) target.vehicleNote = vehicleNote;
    }
    state.lastCreatedBookingId = createdId;
    viewLastPassBtn.hidden = !createdId;
    modalConfirmation.textContent =
      'Cloud booking saved to your Supabase account and listed in "My bookings"!';
    return;
  }

  // Local Demo Mode save
  const newBookingId = `booking-${Date.now()}`;
  state.bookings.unshift({
    id: newBookingId,
    spaceId: space.id,
    spaceTitle: space.title,
    type: space.type,
    neighborhood: space.neighborhood,
    date: selectedDate,
    startTime,
    endTime,
    hours,
    totalPrice: pricing.total,
    vehicleNote
  });
  saveStorageJson(BOOKINGS_STORAGE_KEY, state.bookings);
  state.lastCreatedBookingId = newBookingId;
  viewLastPassBtn.hidden = false;

  renderAll({ shouldFitBounds: false });
  modalConfirmation.textContent =
    'Simulated reservation saved to "My bookings" below! Click above to view your Parking Pass.';
});

bookingsList.addEventListener("click", async (event) => {
  const passBtn = event.target.closest(".open-pass-btn");
  if (passBtn) {
    openParkingPassModal(passBtn.dataset.bookingId);
    return;
  }

  const viewBtn = event.target.closest(".view-booked-space-btn");
  if (viewBtn) {
    openSpaceDetailModal(viewBtn.dataset.spaceId);
    return;
  }

  const cancelBtn = event.target.closest(".cancel-booking-btn");
  if (cancelBtn) {
    const bookingId = cancelBtn.dataset.bookingId;

    if (isCloudMode && state.currentUser) {
      const { error } = await supabaseClient
        .from("bookings")
        .delete()
        .eq("id", bookingId)
        .eq("driver_id", state.currentUser.id);

      if (!error) {
        await refreshCloudData({ shouldFitBounds: false });
      }
      return;
    }

    state.bookings = state.bookings.filter((item) => item.id !== bookingId);
    saveStorageJson(BOOKINGS_STORAGE_KEY, state.bookings);
    renderAll({ shouldFitBounds: false });
  }
});

clearBookingsBtn.addEventListener("click", () => {
  if (isCloudMode) return;
  state.bookings = [];
  saveStorageJson(BOOKINGS_STORAGE_KEY, state.bookings);
  renderAll({ shouldFitBounds: false });
});

[hostRateInput, hostHoursInput, hostDaysInput].forEach((input) => {
  input.addEventListener("input", updateHostEstimator);
});

hostForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isCloudMode && !state.currentUser) {
    openAuthModal("Sign in as a host to publish a space to Supabase.");
    return;
  }

  const title = document.getElementById("host-title").value.trim();
  const type = document.getElementById("host-type").value;
  const neighborhood = document.getElementById("host-location").value.trim();
  const hourlyPrice = Number(document.getElementById("host-price").value);
  const availableTimes = document.getElementById("host-hours-text").value.trim();
  const covered = document.getElementById("host-covered").checked;
  const evCharging = document.getElementById("host-ev").checked;

  const features = [isCloudMode ? "Host listing" : "Host preview"];
  if (covered) features.push("Covered");
  if (evCharging) features.push("EV Charging");

  const hostKindMap = {
    "Home Driveway": "Homeowner",
    "Apartment Garage": "Apartment Building",
    "Office Lot": "Office Building",
    "Mall Parking": "Shopping Mall"
  };

  const coords = getNeighborhoodCoordinates(neighborhood);

  if (isCloudMode && state.currentUser) {
    hostFeedback.textContent = "Publishing space to Supabase...";
    const { error } = await supabaseClient.from("spaces").insert({
      host_id: state.currentUser.id,
      title,
      location: `${neighborhood} • Published host space`,
      neighborhood,
      type,
      host_kind: hostKindMap[type] || "Host",
      host_name: state.currentUser.email.split("@")[0],
      hourly_price: hourlyPrice,
      daily_price: hourlyPrice * 5,
      available_times: availableTimes,
      covered,
      ev_charging: evCharging,
      rating: 5.0,
      reviews: 1,
      vehicle_size: "Standard passenger cars & SUVs",
      access_notes: "Published via SpotShare host form.",
      nearby_landmark: `${neighborhood} neighborhood`,
      lat: coords.lat,
      lng: coords.lng,
      features
    });

    if (error) {
      hostFeedback.textContent = `Could not publish space: ${error.message}`;
      return;
    }

    hostForm.reset();
    document.getElementById("host-price").value = "5";
    document.getElementById("host-hours-text").value = "Mon–Fri • 8:00 AM – 6:00 PM";
    await refreshCloudData({ shouldFitBounds: true });
    hostFeedback.textContent = `"${title}" was published to Supabase and added to the map!`;
    return;
  }

  // Local Demo Mode save
  const newSpace = {
    id: `custom-${Date.now()}`,
    title,
    location: `${neighborhood} • Saved host preview`,
    neighborhood,
    type,
    hostKind: hostKindMap[type] || "Host",
    hostName: "You (Host preview)",
    hourlyPrice,
    dailyPrice: hourlyPrice * 5,
    availableTimes,
    covered,
    evCharging,
    rating: 5.0,
    reviews: 1,
    vehicleSize: "Standard passenger cars & SUVs",
    accessNotes: "Added as a saved preview listing in this browser.",
    nearbyLandmark: `${neighborhood} neighborhood`,
    lat: coords.lat,
    lng: coords.lng,
    mapX: coords.mapX,
    mapY: coords.mapY,
    features,
    sampleReviews: [
      { author: "Sample Preview", rating: "5.0", text: "Your new host listing preview is live on the map and list!" }
    ]
  };

  customSpaces.unshift(newSpace);
  saveStorageJson(CUSTOM_SPACES_STORAGE_KEY, customSpaces);
  allSpaces = [...customSpaces, ...SAMPLE_SPACES];

  resetAllFilters();
  hostForm.reset();
  document.getElementById("host-price").value = "5";
  document.getElementById("host-hours-text").value = "Mon–Fri • 8:00 AM – 6:00 PM";
  hostFeedback.textContent = `"${title}" was saved in this browser and added to the map and results above!`;
});

customListingsList.addEventListener("click", async (event) => {
  const pauseBtn = event.target.closest(".toggle-pause-space-btn");
  if (pauseBtn && !isCloudMode) {
    const spaceId = pauseBtn.dataset.spaceId;
    customSpaces = customSpaces.map((item) =>
      item.id === spaceId ? { ...item, paused: !item.paused } : item
    );
    saveStorageJson(CUSTOM_SPACES_STORAGE_KEY, customSpaces);
    allSpaces = [...customSpaces, ...SAMPLE_SPACES];
    renderAll({ shouldFitBounds: true });
    return;
  }

  const removeBtn = event.target.closest(".remove-custom-space-btn");
  if (!removeBtn) return;

  const spaceId = removeBtn.dataset.spaceId;

  if (isCloudMode && state.currentUser) {
    const { error } = await supabaseClient
      .from("spaces")
      .delete()
      .eq("id", spaceId)
      .eq("host_id", state.currentUser.id);

    if (!error) {
      if (state.selectedSpaceId === spaceId) state.selectedSpaceId = null;
      await refreshCloudData({ shouldFitBounds: true });
    }
    return;
  }

  customSpaces = customSpaces.filter((item) => item.id !== spaceId);
  saveStorageJson(CUSTOM_SPACES_STORAGE_KEY, customSpaces);
  allSpaces = [...customSpaces, ...SAMPLE_SPACES];

  if (state.selectedSpaceId === spaceId) {
    state.selectedSpaceId = null;
  }
  renderAll({ shouldFitBounds: true });
});

// =========================================================
// INITIAL PAGE STARTUP
// =========================================================
async function bootApp() {
  setDefaultDate();
  updateHostEstimator();
  initMap();

  if (isCloudMode) {
    const { data } = await supabaseClient.auth.getSession();
    state.currentUser = data?.session?.user || null;

    supabaseClient.auth.onAuthStateChange(async (_event, session) => {
      state.currentUser = session?.user || null;
      await refreshCloudData({ shouldFitBounds: false });
    });

    await refreshCloudData({ shouldFitBounds: true });
  } else {
    renderAll({ shouldFitBounds: true });
  }
}

bootApp();
