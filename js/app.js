let buses = [];
async function startApp() {
  try {
    const response = await fetch('data/buses.json');
    if (!response.ok) throw new Error('Cannot load data/buses.json');
    buses = await response.json();
    populateLocations(buses);
    renderBusList(buses);
    window.routerideApp = { setBuses(next) { buses = next; renderBusList(next); } };
  } catch (error) {
    document.querySelector('#bus-results').textContent = 'Bus data could not be loaded.';
  }
}
function populateLocations(list) {
  const origins = [...new Set(list.map(b => b.origin))].sort();
  const destinations = [...new Set(list.map(b => b.destination))].sort();
  for (const origin of origins) document.querySelector('#origin').add(new Option(origin, origin));
  for (const destination of destinations) document.querySelector('#destination').add(new Option(destination, destination));
  const date = document.querySelector('#journey-date');
  date.min = new Date().toISOString().slice(0,10);
}
function renderBusList(list) {
  const target = document.querySelector('#bus-results');
  document.querySelector('#result-count').textContent = `${list.length} service(s)`;
  target.innerHTML = list.length ? list.map(bus => `<article class="bus-card"><h3>${bus.operator}</h3><p>${bus.busId} | ${bus.busType}</p><p>${bus.origin} → ${bus.destination}</p><p>${bus.departure} to ${bus.arrival}</p><p>₹${bus.fare} | ${bus.availableSeats} seats</p><button data-bus-id="${bus.busId}" type="button">Select bus</button></article>`).join('') : '<p>No buses match this search.</p>';
}
document.addEventListener('DOMContentLoaded', () => { startApp(); window.routeride?.init(); });