// RouteRide v2.0.1 - application initialization and search

(() => {

    "use strict";
 
    const busList = document.getElementById("bus-list");

    const searchForm = document.getElementById("search-form");

    const searchMessage = document.getElementById("search-message");

    const fromInput = document.getElementById("from");

    const toInput = document.getElementById("to");

    const dateInput = document.getElementById("journey-date");

    const sortInput = document.getElementById("bus-sort");

    const typeFilterInput = document.getElementById("bus-type-filter");

    const minimumFareInput = document.getElementById("minimum-fare");

    const maximumFareInput = document.getElementById("maximum-fare");
 
    let buses = [];
 
    function localDateString(date) {

        const year = date.getFullYear();

        const month = String(date.getMonth() + 1).padStart(2, "0");

        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }
 
    function today() {

        return localDateString(new Date());

    }
 
    function setDefaultDate() {

        const candidate = "2026-12-18";

        let defaultDate = candidate > today() ? candidate : "";

        if (!defaultDate) {

            const next = new Date();

            next.setDate(next.getDate() + 1);

            defaultDate = localDateString(next);

        }

        dateInput.value = defaultDate;

        dateInput.min = localDateString(new Date(Date.now() + 86400000));

    }

    function replaceOptions(select, placeholder, values, selectedValue = "") {

        select.replaceChildren(new Option(placeholder, ""));

        values.forEach(value => select.add(new Option(value, value)));

        select.value = values.includes(selectedValue) ? selectedValue : "";

    }

    function populateRouteOptions() {

        const origins = [...new Set(buses.map(bus => bus.from))].sort();

        const destinations = [...new Set(buses.map(bus => bus.to))].sort();

        replaceOptions(fromInput, "Select Origin", origins);

        replaceOptions(toInput, "Select Destination", destinations);

        replaceOptions(typeFilterInput, "All bus types", [...new Set(buses.map(bus => bus.type))].sort());

        fromInput.addEventListener("change", () => {

            const availableDestinations = [...new Set(buses

                .filter(bus => bus.from === fromInput.value)

                .map(bus => bus.to))].sort();

            replaceOptions(toInput, "Select Destination", availableDestinations, toInput.value);

        });

    }
 
    function setMessage(text, type = "error") {

        searchMessage.textContent = text;

        searchMessage.dataset.type = type;

    }
 
    async function loadBuses() {

        try {

            const response = await fetch("data/buses.json", { cache: "no-store" });

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const data = await response.json();

            if (!Array.isArray(data) || data.length < 6) {

                throw new Error("Bus schedule is missing or malformed");

            }

            buses = data.filter(bus =>

                typeof bus.id === "string" && typeof bus.name === "string" &&

                typeof bus.from === "string" && typeof bus.to === "string" &&

                Number.isInteger(bus.totalSeats) && Array.isArray(bus.bookedSeats)

            );

            if (buses.length < 6) throw new Error("Bus schedule validation failed");

            populateRouteOptions();

            if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("buses_loaded", { count: buses.length });

            renderDirectory(applyFilters(buses));

        } catch (error) {

            buses = [];

            setMessage("Unable to load the bus schedule. Please refresh and try again.");

            busList.replaceChildren();

            if (window.RouteRideTelemetry) window.RouteRideTelemetry.error(error);

        }

    }
 
    function createTextElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) element.className = className;

        element.textContent = text;

        return element;

    }
 
    function renderDirectory(list) {

        busList.replaceChildren();

        if (list.length === 0) {

            const empty = createTextElement("div", "empty-state", "No buses available for this route and date.");

            const edit = createTextElement("button", "btn secondary-btn", "Edit Search");

            edit.type = "button";

            edit.addEventListener("click", () => document.getElementById("search").scrollIntoView());

            empty.appendChild(edit);

            busList.appendChild(empty);

            return;

        }
 
        list.forEach(bus => {

            const card = document.createElement("article");

            card.className = "bus-card";

            card.dataset.busId = bus.id;
 
            card.appendChild(createTextElement("p", "bus-operator", bus.name));

            card.appendChild(createTextElement("h3", "", `${bus.from} to ${bus.to}`));

            card.appendChild(createTextElement("p", "bus-type", bus.type));
 
            const rating = Number(bus.rating) || 0;

            const reviewCount = Number(bus.reviewCount) || 0;

            const ratingRow = document.createElement("div");

            ratingRow.className = "rating-row";

            ratingRow.innerHTML = `<span class="stars" aria-label="${rating.toFixed(1)} out of 5 stars">★★★★★</span><strong>${rating ? rating.toFixed(1) : "New"}</strong><span>(${reviewCount} reviews)</span>`;

            card.appendChild(ratingRow);
 
            const guarantee = document.createElement("p");

            guarantee.className = "on-time-guarantee";

            guarantee.textContent = `✓ ${Number(bus.onTimePercent) || 0}% on-time · ${bus.onTimeGuaranteed ? "On-time guarantee" : "Scheduled service"}`;

            card.appendChild(guarantee);
 
            const times = document.createElement("div");

            times.className = "journey-times";

            times.appendChild(createTextElement("span", "", `${bus.departure} Departure`));

            times.appendChild(createTextElement("span", "", `${bus.arrival} Arrival`));

            card.appendChild(times);
 
            card.appendChild(createTextElement("p", "journey-duration", `Duration: ${bus.duration}`));
 
            if (Array.isArray(bus.boardingPoints) && Array.isArray(bus.dropPoints)) {

                const routePoints = document.createElement("details");

                routePoints.className = "route-points";

                const routeSummary = document.createElement("summary");

                routeSummary.textContent = `Route stops (${bus.boardingPoints.length} boarding / ${bus.dropPoints.length} drop-off)`;

                routePoints.appendChild(routeSummary);
 
                const boarding = document.createElement("p");

                const boardingStrong = document.createElement("strong");

                boardingStrong.textContent = "Boarding: ";

                boarding.append(boardingStrong, document.createTextNode(bus.boardingPoints.join(" · ")));
 
                const dropping = document.createElement("p");

                const droppingStrong = document.createElement("strong");

                droppingStrong.textContent = "Drop-off: ";

                dropping.append(droppingStrong, document.createTextNode(bus.dropPoints.join(" · ")));
 
                routePoints.append(boarding, dropping);

                card.appendChild(routePoints);

            }
 
            const available = window.RouteRideBooking

                ? window.RouteRideBooking.availableSeats(bus, dateInput.value)

                : bus.totalSeats - bus.bookedSeats.length;

            card.appendChild(createTextElement("p", "available-seats", `${available} seats available`));

            card.appendChild(createTextElement("p", "price", `₹${bus.price} / seat`));
 
            const button = createTextElement("button", "btn", "Select Seats");

            button.type = "button";

            button.disabled = available <= 0;

            button.addEventListener("click", () => {

                if (window.RouteRideBooking) {

                    window.RouteRideBooking.openSeatSelection(bus, dateInput.value);

                }

            });

            card.appendChild(button);

            busList.appendChild(card);

        });

    }
 
    function validateSearch() {

        const from = fromInput.value;

        const to = toInput.value;

        const date = dateInput.value;
 
        if (!from || !to || !date) {

            setMessage("Select an origin, destination, and journey date.");

            return false;

        }

        if (from === to) {

            fromInput.setAttribute("aria-invalid", "true");

            toInput.setAttribute("aria-invalid", "true");

            setMessage("Origin and destination cannot be the same.");

            return false;

        }

        fromInput.removeAttribute("aria-invalid");

        toInput.removeAttribute("aria-invalid");

        if (!date || date <= today()) {

            dateInput.setAttribute("aria-invalid", "true");

            setMessage("Journey date must be later than today's date.");

            return false;

        }

        dateInput.removeAttribute("aria-invalid");

        return true;

    }
 
    function sortBuses(list) {

        const sorted = [...list];

        const sort = sortInput?.value || "default";

        if (sort === "ac") sorted.sort((a, b) => {

            const aAc = a.type.includes("AC") && !a.type.includes("Non-AC") ? 1 : 0;

            const bAc = b.type.includes("AC") && !b.type.includes("Non-AC") ? 1 : 0;

            return bAc - aAc;

        });

        if (sort === "non-ac") sorted.sort((a, b) => {

            const aNonAc = a.type.includes("Non-AC") ? 1 : 0;

            const bNonAc = b.type.includes("Non-AC") ? 1 : 0;

            return bNonAc - aNonAc;

        });

        if (sort === "fare-low") sorted.sort((a, b) => a.price - b.price);

        if (sort === "departure") sorted.sort((a, b) => a.departure.localeCompare(b.departure));

        if (sort === "rating") sorted.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));

        return sorted;

    }

    function applyFilters(list) {

        const minimumFare = minimumFareInput.value === "" ? 0 : Number(minimumFareInput.value);

        const maximumFare = maximumFareInput.value === "" ? Infinity : Number(maximumFareInput.value);

        const filtered = list.filter(bus =>

            (!typeFilterInput.value || bus.type === typeFilterInput.value) &&

            bus.price >= minimumFare && bus.price <= maximumFare

        );

        return sortBuses(filtered);

    }

    function visibleBuses() {

        return fromInput.value && toInput.value

            ? buses.filter(bus => bus.from === fromInput.value && bus.to === toInput.value)

            : buses;

    }
 
    searchForm.addEventListener("submit", event => {

        event.preventDefault();

        if (!validateSearch()) {

            busList.replaceChildren();

            return;

        }

        const matches = applyFilters(buses.filter(bus => bus.from === fromInput.value && bus.to === toInput.value));

        setMessage(matches.length ? `${matches.length} bus(es) found for ${dateInput.value}.` : "No buses available for this route, date, and filter combination.", matches.length ? "success" : "error");

        renderDirectory(matches);

        if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("bus_search", { count: matches.length });

    });
 
    [sortInput, typeFilterInput].forEach(input => input?.addEventListener("change", refreshBusDirectory));

    [minimumFareInput, maximumFareInput].forEach(input => input?.addEventListener("input", refreshBusDirectory));
 
    function refreshBusDirectory() {

        renderDirectory(applyFilters(visibleBuses()));

    }
 
    window.RouteRideApp = {

        buses: () => buses,

        renderDirectory,

        refreshBusDirectory,

        loadBuses,

        validateSearch

    };
 
    setDefaultDate();

    loadBuses();

})();

 