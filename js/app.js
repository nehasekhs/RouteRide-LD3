const STORAGE_KEY = 'routeride.bookings.v1';
const state = { buses: [], bookings: [], selectedBus: null, selectedSeats: new Set(), passengerDetails: new Map(), search: null, storageNotice: '', currency: 'INR', disclaimer: '' };

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function readBookings() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) throw new Error('Stored bookings are not a list.');
    const valid = stored.filter(booking => booking && typeof booking.reference === 'string' && typeof booking.busId === 'string' && typeof booking.journeyDate === 'string' && Array.isArray(booking.seats) && typeof booking.total === 'number');
    if (valid.length !== stored.length) throw new Error('Stored booking data is incomplete.');
    return valid;
  } catch {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* Storage may be unavailable in the browser. */ }
    state.storageNotice = 'Saved booking data was invalid and has been cleared.';
    return [];
  }
}

function saveBookings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings));
    return true;
  } catch {
    setMessage('#booking-message', 'This browser could not save the booking. Check available local storage and try again.');
    return false;
  }
}

function setMessage(selector, message = '') {
  document.querySelector(selector).textContent = message;
}

function formatFare(amount) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: state.currency, maximumFractionDigits: 0 }).format(amount);
}

function normalizeService(service) {
  const definitions = Array.isArray(service.seatLayout) ? service.seatLayout : service.seatLayout?.seats || [];
  const seatIds = definitions.map(seat => typeof seat === 'string' ? seat : seat.id);
  const origin = typeof service.origin === 'string' ? service.origin : service.origin.city;
  const destination = typeof service.destination === 'string' ? service.destination : service.destination.city;
  return {
    ...service,
    origin,
    destination,
    departure: service.departure || service.departureTime,
    arrival: service.arrival || service.arrivalTime,
    fare: service.fare ?? service.baseFare,
    seatLayout: seatIds,
    initialAvailableSeats: service.initialAvailableSeats || seatIds,
    availableSeats: (service.initialAvailableSeats || seatIds).length,
    seatColumns: Array.isArray(service.seatLayout?.columns) ? service.seatLayout.columns.length : 4
  };
}

function bookedSeats(busId, journeyDate) {
  return state.bookings.filter(booking => booking.busId === busId && booking.journeyDate === journeyDate)
    .flatMap(booking => booking.seats);
}

function remainingSeats(bus, journeyDate) {
  const reserved = bookedSeats(bus.busId, journeyDate);
  return bus.initialAvailableSeats.filter(seat => !reserved.includes(seat)).length;
}

function populateLocations(cities) {
  const origins = cities.map(city => city.name).sort();
  const destinations = origins;
  origins.forEach(origin => document.querySelector('#origin').add(new Option(origin, origin)));
  destinations.forEach(destination => document.querySelector('#destination').add(new Option(destination, destination)));
  const date = document.querySelector('#journey-date');
  date.min = localDate();
  const requestedDate = state.defaultJourneyDate;
  date.value = requestedDate && requestedDate >= localDate() ? requestedDate : localDate(1);
}

function filteredBuses() {
  const search = state.search;
  return state.buses.filter(bus => !search || (bus.origin === search.origin && bus.destination === search.destination));
}

function renderBusList() {
  const list = filteredBuses();
  const target = document.querySelector('#bus-results');
  const date = document.querySelector('#journey-date').value || localDate(1);
  document.querySelector('#result-count').textContent = `${list.length} ${list.length === 1 ? 'service' : 'services'}`;
  target.innerHTML = list.length ? list.map((bus, index) => {
    const seats = remainingSeats(bus, date);
    return `<article class="bus-card service-color-${index % 6}">
      <div class="bus-card-top"><span class="bus-type">${escapeHtml(bus.busType)}</span><span class="bus-id">${escapeHtml(bus.busId)}</span></div>
      <h3>${escapeHtml(bus.operator)}</h3>
      <div class="route-line"><strong>${escapeHtml(bus.departure)}</strong><span aria-hidden="true"></span><strong>${escapeHtml(bus.arrival)}</strong></div>
      <div class="route-cities"><span>${escapeHtml(bus.origin)}</span><span>${escapeHtml(bus.destination)}${bus.arrivalDayOffset ? ' · next day' : ''}</span></div>
      <div class="service-detail">${escapeHtml(bus.duration || '')}${bus.featured ? '<span>Featured</span>' : ''}</div>
      <div class="bus-card-bottom"><span class="fare">${formatFare(bus.fare)} <small>/ seat</small></span><span class="remaining">${seats} seats left</span></div>
      <button data-bus-id="${escapeHtml(bus.busId)}" type="button" ${seats === 0 ? 'disabled' : ''}>${seats === 0 ? 'Fully reserved' : 'Choose seats'} <span aria-hidden="true">→</span></button>
    </article>`;
  }).join('') : '<p class="empty-state">No services match these details. Try another route or date.</p>';
}

function seatList(bus) {
  return bus.seatLayout;
}

function renderPassengerFields() {
  const container = document.querySelector('#passenger-fields');
  if (!state.selectedBus || state.selectedSeats.size === 0) {
    container.innerHTML = '<p class="empty-state">Choose one or more seats to enter passenger details.</p>';
    return;
  }
  const selectedSeats = seatList(state.selectedBus).filter(seat => state.selectedSeats.has(seat));
  container.innerHTML = selectedSeats.map((seat, index) => {
    const details = state.passengerDetails.get(seat) || { name: '', age: '', gender: '' };
    const safeSeat = escapeHtml(seat);
    return `<fieldset class="passenger-group">
      <legend>Passenger ${index + 1} · Seat ${safeSeat}</legend>
      <label for="passenger-name-${safeSeat}">Full name</label>
      <input id="passenger-name-${safeSeat}" data-passenger-seat="${safeSeat}" data-passenger-field="name" autocomplete="off" value="${escapeHtml(details.name)}" required>
      <label for="passenger-age-${safeSeat}">Age</label>
      <input id="passenger-age-${safeSeat}" data-passenger-seat="${safeSeat}" data-passenger-field="age" type="number" min="1" max="120" value="${escapeHtml(details.age)}" required>
      <label for="passenger-gender-${safeSeat}">Gender</label>
      <select id="passenger-gender-${safeSeat}" data-passenger-seat="${safeSeat}" data-passenger-field="gender" required>
        <option value="">Select</option><option ${details.gender === 'Female' ? 'selected' : ''}>Female</option><option ${details.gender === 'Male' ? 'selected' : ''}>Male</option><option ${details.gender === 'Non-binary' ? 'selected' : ''}>Non-binary</option>
      </select>
    </fieldset>`;
  }).join('');
}

function renderSeats() {
  const map = document.querySelector('#seat-map');
  const button = document.querySelector('#confirm-booking');
  const summary = document.querySelector('#fare-summary');
  const service = document.querySelector('#selected-service');
  const bus = state.selectedBus;
  if (!bus) {
    map.innerHTML = '';
    map.style.setProperty('--seat-columns', 4);
    service.textContent = 'Select a bus to view its seat map.';
    summary.innerHTML = '<p class="summary-placeholder">Your itemized fare will appear here.</p>';
    button.disabled = true;
    renderPassengerFields();
    return;
  }

  const date = document.querySelector('#journey-date').value || localDate(1);
  const reserved = bookedSeats(bus.busId, date);
  const seats = seatList(bus);
  map.style.setProperty('--seat-columns', bus.seatColumns);
  service.textContent = `${bus.origin} to ${bus.destination} · ${date} · ${remainingSeats(bus, date)} seats remaining`;
  map.innerHTML = seats.map(seat => {
    const unavailable = !bus.initialAvailableSeats.includes(seat) || reserved.includes(seat);
    const selected = state.selectedSeats.has(seat);
    const className = unavailable ? 'reserved' : selected ? 'chosen' : 'open';
    return `<button class="seat-button ${className}" type="button" data-seat="${escapeHtml(seat)}" aria-pressed="${selected}" aria-label="Seat ${escapeHtml(seat)}${unavailable ? ', reserved' : selected ? ', selected' : ', available'}" ${unavailable ? 'disabled' : ''}>${escapeHtml(seat)}</button>`;
  }).join('');
  const total = state.selectedSeats.size * bus.fare;
  summary.innerHTML = `<div class="fare-row"><span>Seats (${state.selectedSeats.size})</span><span>${formatFare(total)}</span></div>
    <div class="fare-row fare-total"><strong>Total</strong><strong>${formatFare(total)}</strong></div>`;
  button.disabled = state.selectedSeats.size === 0;
  renderPassengerFields();
}

function renderBookings() {
  const history = document.querySelector('#booking-history');
  if (state.bookings.length === 0) {
    history.innerHTML = `<p class="empty-state">${state.storageNotice || 'No saved bookings yet. Your confirmed trips will appear here.'}</p>`;
    return;
  }
  history.innerHTML = state.bookings.slice().reverse().map(booking => `<article class="booking-card">
    <div><p class="eyebrow">${escapeHtml(booking.reference)}</p><h3>${escapeHtml(booking.origin)} <span aria-hidden="true">→</span> ${escapeHtml(booking.destination)}</h3>
    <p>${escapeHtml(booking.operator)} · ${escapeHtml(booking.journeyDate)} · ${escapeHtml(booking.departure)}</p>
    <p>Seats ${booking.seats.map(escapeHtml).join(', ')} · Total ${formatFare(booking.total)}</p>
    ${Array.isArray(booking.passengers) ? `<p>${booking.passengers.map(passenger => `${escapeHtml(passenger.seat)}: ${escapeHtml(passenger.name)} (${escapeHtml(passenger.age)})`).join(' · ')}</p>` : ''}</div>
    <button class="cancel-button" type="button" data-cancel-ref="${escapeHtml(booking.reference)}">Cancel booking</button>
  </article>`).join('');
}

function selectBus(busId) {
  state.selectedBus = state.buses.find(bus => bus.busId === busId) || null;
  state.selectedSeats.clear();
  state.passengerDetails.clear();
  setMessage('#booking-message');
  setMessage('#seat-message');
  renderSeats();
  document.querySelector('#booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function confirmBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!state.selectedBus || state.selectedSeats.size === 0) {
    setMessage('#booking-message', 'Choose at least one available seat before confirming.');
    return;
  }
  if (!form.reportValidity()) return;
  const date = document.querySelector('#journey-date').value;
  if (date < localDate()) {
    setMessage('#booking-message', 'Choose a future journey date.');
    return;
  }
  const reserved = bookedSeats(state.selectedBus.busId, date);
  if ([...state.selectedSeats].some(seat => reserved.includes(seat))) {
    state.selectedSeats.clear();
    renderSeats();
    setMessage('#booking-message', 'One or more selected seats are no longer available. Please choose again.');
    return;
  }
  const booking = {
    reference: `RR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    busId: state.selectedBus.busId,
    operator: state.selectedBus.operator,
    origin: state.selectedBus.origin,
    destination: state.selectedBus.destination,
    journeyDate: date,
    departure: state.selectedBus.departure,
    seats: [...state.selectedSeats],
    fare: state.selectedBus.fare,
    total: state.selectedSeats.size * state.selectedBus.fare,
    passengers: seatList(state.selectedBus).filter(seat => state.selectedSeats.has(seat)).map(seat => {
      const details = state.passengerDetails.get(seat);
      return { seat, name: details.name.trim(), age: Number(details.age), gender: details.gender };
    }),
    contact: {
      mobile: document.querySelector('#mobile').value,
      email: document.querySelector('#email').value.trim()
    }
  };
  state.bookings.push(booking);
  if (!saveBookings()) {
    state.bookings.pop();
    return;
  }
  document.querySelector('#confirmation').innerHTML = `<div class="confirmation-panel"><p class="eyebrow">Booking confirmed · ${escapeHtml(booking.reference)}</p><h2>${escapeHtml(booking.origin)} to ${escapeHtml(booking.destination)}</h2><p>${escapeHtml(booking.operator)} · ${escapeHtml(booking.journeyDate)} · Departure ${escapeHtml(booking.departure)}</p><p>Seats ${booking.seats.map(escapeHtml).join(', ')} · Total ${formatFare(booking.total)}</p><p>${booking.passengers.map(passenger => `${escapeHtml(passenger.seat)}: ${escapeHtml(passenger.name)} (${escapeHtml(passenger.age)})`).join(' · ')}</p><p class="demo-note">Demonstration only. This is not a real ticket.</p></div>`;
  setMessage('#booking-message', 'Your demonstration booking has been saved in this browser.');
  state.selectedSeats.clear();
  state.passengerDetails.clear();
  form.reset();
  renderSeats();
  renderBookings();
  renderBusList();
  document.querySelector('#confirmation').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelBooking(reference) {
  const booking = state.bookings.find(item => item.reference === reference);
  if (!booking || !window.confirm(`Cancel booking ${reference}? The seats will become available again in this browser.`)) return;
  state.bookings = state.bookings.filter(item => item.reference !== reference);
  if (!saveBookings()) {
    state.bookings.push(booking);
    return;
  }
  renderBookings();
  renderBusList();
  renderSeats();
}

async function startApp() {
  const target = document.querySelector('#bus-results');
  target.innerHTML = '<p class="loading-state">Loading fictional services…</p>';
  try {
    const dataUrl = new URL('data/buses.json', document.baseURI);
    const response = await fetch(dataUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Bus data request returned ${response.status}.`);
    const data = await response.json();
    if (!Array.isArray(data.services) || data.services.length === 0 || data.services.some(bus => !bus.busId || !bus.operator || !bus.origin?.city || !bus.destination?.city || !Number.isFinite(bus.baseFare))) {
      throw new Error('Bus data has an unexpected format.');
    }
    state.currency = data.currency || 'INR';
    state.disclaimer = data.disclaimer || '';
    state.defaultJourneyDate = data.defaultDemoJourneyDate;
    state.buses = data.services.map(normalizeService);
    populateLocations(data.cities);
    document.querySelector('#data-disclaimer').textContent = state.disclaimer;
    state.bookings = readBookings();
    renderBusList();
    renderBookings();
    renderSeats();
    window.routerideApp = { setBuses(next) { state.buses = next; renderBusList(); } };
  } catch (error) {
    target.innerHTML = '<p class="empty-state error-state">Bus services could not be loaded. Run this site through an HTTP server (such as VS Code Live Server); browsers block the JSON request when the page is opened as a local file.</p>';
    document.querySelector('#result-count').textContent = 'Data unavailable';
    console.error('RouteRide bus data could not be loaded:', error);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  state.search = null;
  document.querySelector('#search-form').addEventListener('submit', event => {
    event.preventDefault();
    const origin = document.querySelector('#origin').value;
    const destination = document.querySelector('#destination').value;
    const date = document.querySelector('#journey-date').value;
    if (!origin || !destination || !date) {
      setMessage('#search-message', 'Select an origin, destination and journey date.');
      return;
    }
    if (origin === destination) {
      setMessage('#search-message', 'Origin and destination must be different cities.');
      return;
    }
    if (date < localDate()) {
      setMessage('#search-message', 'Journey date cannot be in the past.');
      return;
    }
    state.search = { origin, destination, date };
    setMessage('#search-message');
    state.selectedBus = null;
    state.selectedSeats.clear();
    state.passengerDetails.clear();
    setMessage('#booking-message');
    renderBusList();
    renderSeats();
    document.querySelector('#bus-search').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelector('#bus-results').addEventListener('click', event => {
    const button = event.target.closest('[data-bus-id]');
    if (button && !button.disabled) selectBus(button.dataset.busId);
  });
  document.querySelector('#journey-date').addEventListener('change', () => {
    if (state.selectedBus) {
      state.selectedSeats.clear();
      state.passengerDetails.clear();
      renderSeats();
    }
    renderBusList();
  });
  document.querySelector('#seat-map').addEventListener('click', event => {
    const button = event.target.closest('[data-seat]');
    if (!button || button.disabled) return;
    const seat = button.dataset.seat;
    if (state.selectedSeats.has(seat)) {
      state.selectedSeats.delete(seat);
      state.passengerDetails.delete(seat);
    } else {
      state.selectedSeats.add(seat);
      state.passengerDetails.set(seat, { name: '', age: '', gender: '' });
    }
    setMessage('#seat-message');
    renderSeats();
  });
  document.querySelector('#passenger-fields').addEventListener('input', event => {
    const input = event.target.closest('[data-passenger-seat]');
    if (!input) return;
    const details = state.passengerDetails.get(input.dataset.passengerSeat);
    if (details) details[input.dataset.passengerField] = input.value;
  });
  document.querySelector('#passenger-fields').addEventListener('change', event => {
    const input = event.target.closest('[data-passenger-seat]');
    if (!input) return;
    const details = state.passengerDetails.get(input.dataset.passengerSeat);
    if (details) details[input.dataset.passengerField] = input.value;
  });
  document.querySelector('#passenger-form').addEventListener('submit', confirmBooking);
  document.querySelector('#booking-history').addEventListener('click', event => {
    const button = event.target.closest('[data-cancel-ref]');
    if (button) cancelBooking(button.dataset.cancelRef);
  });
  startApp();
});