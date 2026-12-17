// RouteRide v2.0.1 - booking, persistence, and cancellation

(() => {

    "use strict";
 
    const BOOKINGS_KEY = "routeride_bookings_v1";

    const SEAT_STATE_KEY = "routeride_seat_state_v1";

    const RELEASE_KEY = "routeride_release_version";

    const RELEASE_VERSION = "2.0.1";

    const SERVICE_FEE = 49;
 
    const bookingSection = document.getElementById("booking-section");

    const seatMap = document.getElementById("seat-map");

    const seatSummary = document.getElementById("seat-summary");

    const bookingForm = document.getElementById("booking-form");

    const confirmation = document.getElementById("booking-confirmation");

    const historyContainer = document.getElementById("booking-history");

    const storageMessage = document.getElementById("storage-message");
 
    let selectedBus = null;

    let selectedDate = "";

    let selectedSeats = [];

    let passengerDetails = new Map();
 
    function safeRead(key, fallback) {

        try {

            const raw = localStorage.getItem(key);

            if (raw === null) return fallback;

            const parsed = JSON.parse(raw);

            return parsed;

        } catch (_) {

            return { __invalid: true, value: fallback };

        }

    }
 
    function readBookings() {

        const stored = safeRead(BOOKINGS_KEY, []);

        if (stored.__invalid) {

            storageMessage.textContent = "Saved booking data was unreadable. It was ignored so the app could recover safely.";

            return [];

        }

        if (!Array.isArray(stored)) {

            storageMessage.textContent = "Saved booking data has an invalid format. No invalid bookings were loaded.";

            return [];

        }

        const valid = stored.filter(item =>

            item && typeof item.reference === "string" && typeof item.busId === "string" &&

            typeof item.journeyDate === "string" && Array.isArray(item.seats) &&

            typeof item.operator === "string" && typeof item.status === "string"

        );

        if (valid.length !== stored.length) {

            storageMessage.textContent = "Some saved booking records were malformed and were safely ignored.";

        }

        return valid;

    }
 
    function writeBookings(bookings) {

        try {

            localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));

            const seatState = bookings

                .filter(booking => booking.status === "Confirmed")

                .map(booking => ({ busId: booking.busId, journeyDate: booking.journeyDate, seats: [...booking.seats], passengers: booking.passengers || [] }));

            localStorage.setItem(SEAT_STATE_KEY, JSON.stringify(seatState));

            localStorage.setItem(RELEASE_KEY, RELEASE_VERSION);

            return true;

        } catch (_) {

            storageMessage.textContent = "The browser could not save this booking. Check localStorage permissions or available storage.";

            if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("booking_failure", { reason: "local_storage" });

            return false;

        }

    }
 
    function activeSeatNumbers(bus, date) {

        const initial = Array.isArray(bus.bookedSeats) ? bus.bookedSeats : [];

        const seats = new Set(initial);

        readBookings().filter(booking =>

            booking.busId === bus.id && booking.journeyDate === date && booking.status === "Confirmed"

        ).forEach(booking => booking.seats.forEach(seat => seats.add(seat)));

        return seats;

    }
 
    function normalizedGender(gender) {

        if (gender === "Male") return "male";

        if (gender === "Female") return "female";

        return "mixed";

    }
 
    function bookingGenderForSeat(bus, date, seatNumber) {

        const booking = readBookings().find(item =>

            item.status === "Confirmed" && item.busId === bus.id &&

            item.journeyDate === date && Array.isArray(item.seats) && item.seats.includes(seatNumber)

        );

        if (!booking) return "mixed";

        const passenger = Array.isArray(booking.passengers)

            ? booking.passengers.find(item => Number(item.seat) === seatNumber)

            : booking.passenger;

        return passenger ? normalizedGender(passenger.gender) : "mixed";

    }
 
    function pairGenderConflict(bus, date, seatNumber) {

        const pairStart = seatNumber % 2 === 1 ? seatNumber : seatNumber - 1;

        const pairEnd = pairStart + 1;

        const selectedGender = passengerDetails.get(seatNumber)?.gender;

        const requestedGender = selectedGender === "Male" || selectedGender === "Female"

            ? normalizedGender(selectedGender)

            : "mixed";
 
        for (const adjacentSeat of [pairStart, pairEnd]) {

            if (adjacentSeat === seatNumber) continue;

            if (selectedSeats.includes(adjacentSeat)) {

                const adjacentGender = passengerDetails.get(adjacentSeat)?.gender;

                if (adjacentGender && requestedGender !== "mixed" && normalizedGender(adjacentGender) !== "mixed" && normalizedGender(adjacentGender) !== requestedGender) return true;

            }

            if (!activeSeatNumbers(bus, date).has(adjacentSeat)) continue;

            const adjacentGender = bookingGenderForSeat(bus, date, adjacentSeat);

            if (adjacentGender !== "mixed" && requestedGender !== "mixed" && adjacentGender !== requestedGender) {

                return true;

            }

        }

        return false;

    }
 
    function refreshSeatMap() {

        if (!selectedBus) return;

        for (const seat of seatMap.queryChildren ? [] : seatMap.querySelectorAll(".seat")) {

            const seatNumber = Number(seat.dataset.seatNumber || seat.textContent);

            const unavailable = activeSeatNumbers(selectedBus, selectedDate).has(seatNumber);

            const gender = bookingGenderForSeat(selectedBus, selectedDate, seatNumber);

            const conflict = pairGenderConflict(selectedBus, selectedDate, seatNumber);
 
            seat.classList.remove("booked", "male", "female", "mixed", "selected", "gender-blocked");

            seat.disabled = unavailable || conflict;

            seat.setAttribute("aria-pressed", selectedSeats.includes(seatNumber) ? "true" : "false");
 
            if (unavailable) {

                seat.classList.add("booked", gender);

                seat.title = gender === "mixed" ? "Booked" : `Booked by ${gender}`;

                seat.setAttribute("aria-label", `Seat ${seatNumber}, booked${gender === "mixed" ? "" : ` by ${gender}`}`);

            } else if (conflict) {

                seat.classList.add("gender-blocked");

                seat.title = "Not allowed in this double seat for your selected gender";

                seat.setAttribute("aria-label", `Seat ${seatNumber}, unavailable for selected gender`);

            } else {

                if (selectedSeats.includes(seatNumber)) seat.classList.add("selected");

                seat.title = "Available";

                seat.setAttribute("aria-label", `Seat ${seatNumber}, available`);

            }

        }

    }
 
    function availableSeats(bus, date = "") {

        const bookings = readBookings();

        let unavailable;

        if (date) {

            unavailable = activeSeatNumbers(bus, date);

        } else {

            unavailable = new Set(Array.isArray(bus.bookedSeats) ? bus.bookedSeats : []);

            bookings.filter(booking => booking.busId === bus.id && booking.status === "Confirmed").forEach(booking => booking.seats.forEach(seat => unavailable.add(seat)));

        }

        return bus.totalSeats - unavailable.size;

    }
 
    function openSeatSelection(bus, date) {

        selectedBus = bus;

        selectedDate = date;

        selectedSeats = [];

        passengerDetails.clear();

        bookingSection.hidden = false;

        confirmation.replaceChildren();

        seatMap.replaceChildren();

        seatSummary.textContent = `${bus.name} | ${bus.from} to ${bus.to} | ${date}`;
 
        populateRoutePoints(bus);
 
        const unavailable = activeSeatNumbers(bus, date);

        for (let seatNumber = 1; seatNumber <= bus.totalSeats; seatNumber += 1) {

            const seat = document.createElement("button");

            seat.type = "button";

            seat.className = "seat";

            seat.textContent = String(seatNumber);

            seat.dataset.seatNumber = String(seatNumber);

            seat.setAttribute("aria-pressed", "false");

            seat.setAttribute("aria-label", `Seat ${seatNumber}${unavailable.has(seatNumber) ? " booked" : " available"}`);

            if (unavailable.has(seatNumber)) {

                const gender = bookingGenderForSeat(bus, date, seatNumber);

                seat.classList.add("booked", gender);

                seat.disabled = true;

                seat.title = gender === "mixed" ? "Booked" : `Booked by ${gender}`;

            } else {

                seat.addEventListener("click", () => toggleSeat(seatNumber, seat));

            }

            seatMap.appendChild(seat);

        }

        refreshSeatMap();

        updateFare();

        bookingSection.scrollIntoView({ behavior: "smooth", block: "start" });

        if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("seat_selection_opened", { busId: bus.id });

    }
 
    function populateRoutePoints(bus) {

        const boardingSelect = document.getElementById("boarding-point");

        const dropSelect = document.getElementById("drop-point");

        if (!boardingSelect || !dropSelect) return;
 
        boardingSelect.replaceChildren(new Option("Select boarding point", ""));

        dropSelect.replaceChildren(new Option("Select drop-off point", ""));
 
        (Array.isArray(bus.boardingPoints) ? bus.boardingPoints : []).forEach(point => {

            boardingSelect.add(new Option(point, point));

        });

        (Array.isArray(bus.dropPoints) ? bus.dropPoints : []).forEach(point => {

            dropSelect.add(new Option(point, point));

        });

    }

    function renderPassengerFields() {

        const container = document.getElementById("passenger-details");

        if (!container) return;

        container.replaceChildren();

        if (!selectedSeats.length) {

            const empty = document.createElement("p");

            empty.className = "empty-state passenger-empty";

            empty.textContent = "Choose seats to enter each passenger's details.";

            container.appendChild(empty);

            return;

        }

        selectedSeats.forEach((seatNumber, index) => {

            const details = passengerDetails.get(seatNumber) || { name: "", age: "", gender: "" };

            const group = document.createElement("fieldset");

            group.className = "passenger-entry";

            const legend = document.createElement("legend");

            legend.textContent = `Passenger ${index + 1} · Seat ${seatNumber}`;

            group.appendChild(legend);

            [

                { field: "name", label: "Full Name", type: "text" },

                { field: "age", label: "Age", type: "number" },

                { field: "gender", label: "Gender", type: "select" }

            ].forEach(definition => {

                const id = `passenger-${definition.field}-${seatNumber}`;

                const errorId = `${id}-error`;

                const label = document.createElement("label");

                label.htmlFor = id;

                label.textContent = definition.label;

                group.appendChild(label);

                let input;

                if (definition.type === "select") {

                    input = document.createElement("select");

                    input.add(new Option("Select Gender", ""));

                    ["Female", "Male", "Non-binary", "Prefer not to say"].forEach(value => input.add(new Option(value, value)));

                } else {

                    input = document.createElement("input");

                    input.type = definition.type;

                    if (definition.field === "age") {

                        input.min = "1";

                        input.max = "120";

                    } else {

                        input.autocomplete = "off";

                    }

                }

                input.id = id;

                input.required = true;

                input.value = details[definition.field] || "";

                input.dataset.passengerSeat = String(seatNumber);

                input.dataset.passengerField = definition.field;

                input.setAttribute("aria-describedby", errorId);

                group.appendChild(input);

                const error = document.createElement("span");

                error.id = errorId;

                error.className = "field-error";

                group.appendChild(error);

            });

            container.appendChild(group);

        });

    }
 
    function toggleSeat(seatNumber, button) {

        if (pairGenderConflict(selectedBus, selectedDate, seatNumber)) {

            confirmation.textContent = "This double seat is reserved for the other gender. Choose another seat in a compatible double-seat pair.";

            return;

        }

        if (!activeSeatNumbers(selectedBus, selectedDate).has(seatNumber)) {

            const index = selectedSeats.indexOf(seatNumber);

            if (index >= 0) {

                selectedSeats.splice(index, 1);

                button.classList.remove("selected");

                button.setAttribute("aria-pressed", "false");

            } else {

                selectedSeats.push(seatNumber);

                button.classList.add("selected");

                button.setAttribute("aria-pressed", "true");

            }

            selectedSeats.sort((a, b) => a - b);

            if (index >= 0) passengerDetails.delete(seatNumber);

            else if (!passengerDetails.has(seatNumber)) passengerDetails.set(seatNumber, { name: "", age: "", gender: "" });

            renderPassengerFields();

            updateFare();

            refreshSeatMap();

            if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("seat_toggled", { seat: seatNumber });

        }

    }
 
    function updateFare() {

        const count = selectedSeats.length;

        const fare = selectedBus ? selectedBus.price : 0;

        const subtotal = count * fare;

        const serviceFee = count ? SERVICE_FEE : 0;

        document.getElementById("selected-seat-count").textContent = `Selected seats: ${count}${selectedSeats.length ? ` (${selectedSeats.join(", ")})` : ""}`;

        document.getElementById("fare-per-seat").textContent = `Fare per seat: ₹${fare.toLocaleString("en-IN")}`;

        document.getElementById("fare-subtotal").textContent = `Ticket subtotal: ₹${subtotal.toLocaleString("en-IN")}`;

        document.getElementById("service-fee").textContent = `Service fee: ₹${serviceFee.toLocaleString("en-IN")}`;

        document.getElementById("fare-summary").textContent = `Total fare: ₹${(subtotal + serviceFee).toLocaleString("en-IN")}`;

    }
 
    function setFieldError(inputId, errorId, message) {

        const input = document.getElementById(inputId);

        const error = document.getElementById(errorId);

        if (!input || !error) return;

        error.textContent = message;

        if (message) {

            input.setAttribute("aria-invalid", "true");

        } else {

            input.removeAttribute("aria-invalid");

        }

    }
 
    function clearPassengerErrors() {

        bookingForm.querySelectorAll(".field-error").forEach(error => { error.textContent = ""; });

        bookingForm.querySelectorAll('[aria-invalid="true"]').forEach(input => input.removeAttribute("aria-invalid"));

        setFieldError("passenger-mobile", "passenger-mobile-error", "");

        setFieldError("passenger-email", "passenger-email-error", "");

        setFieldError("boarding-point", "boarding-point-error", "");

        setFieldError("drop-point", "drop-point-error", "");

    }
 
    function validatePassenger() {

        clearPassengerErrors();

        let valid = true;

        const mobile = document.getElementById("passenger-mobile").value.trim();

        const email = document.getElementById("passenger-email").value.trim();

        const boardingPoint = document.getElementById("boarding-point")?.value || "";

        const dropPoint = document.getElementById("drop-point")?.value || "";

        const passengerRating = Number(document.getElementById("passenger-rating")?.value || 0);
 
        if (!/^\d{10}$/.test(mobile)) { setFieldError("passenger-mobile", "passenger-mobile-error", "Enter a 10-digit mobile number."); valid = false; }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError("passenger-email", "passenger-email-error", "Enter a valid email address."); valid = false; }

        if (!boardingPoint) { setFieldError("boarding-point", "boarding-point-error", "Select a boarding point."); valid = false; }

        if (!dropPoint) { setFieldError("drop-point", "drop-point-error", "Select a drop-off point."); valid = false; }

        if (!selectedBus) {

            confirmation.textContent = "Select a bus before entering passenger details.";

            valid = false;

        }

        if (selectedSeats.length === 0) {

            confirmation.textContent = "Select at least one available seat.";

            valid = false;

        }

        selectedSeats.forEach(seatNumber => {

            const details = passengerDetails.get(seatNumber) || {};

            const nameId = `passenger-name-${seatNumber}`;

            const ageId = `passenger-age-${seatNumber}`;

            const genderId = `passenger-gender-${seatNumber}`;

            if ((details.name || "").trim().length < 2) {

                setFieldError(nameId, `${nameId}-error`, "Enter this passenger's full name.");

                valid = false;

            }

            const age = Number(details.age);

            if (!Number.isInteger(age) || age < 1 || age > 120) {

                setFieldError(ageId, `${ageId}-error`, "Enter a valid age from 1 to 120.");

                valid = false;

            }

            if (!details.gender) {

                setFieldError(genderId, `${genderId}-error`, "Select this passenger's gender option.");

                valid = false;

            } else if (selectedBus && pairGenderConflict(selectedBus, selectedDate, seatNumber)) {

                setFieldError(genderId, `${genderId}-error`, "This seat conflicts with the adjacent booked seat's gender rule.");

                valid = false;

            }

        });

        const now = new Date();

        const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

        if (!selectedDate || selectedDate <= localToday) {

            confirmation.textContent = "Journey date must be later than today's date.";

            valid = false;

        }

        const unavailable = selectedBus ? activeSeatNumbers(selectedBus, selectedDate) : new Set();

        if (selectedBus && selectedSeats.some(seat => unavailable.has(seat))) {

            confirmation.textContent = "One or more selected seats are no longer available. Please choose again.";

            openSeatSelection(selectedBus, selectedDate);

            valid = false;

        }

        if (!valid) {

            const firstInvalid = bookingForm.querySelector('[aria-invalid="true"]');

            if (firstInvalid) firstInvalid.focus();

        }

        return valid;

    }
 
    function createReference() {

        const bookings = readBookings();

        let reference;

        do {

            const random = typeof crypto !== "undefined" && crypto.randomUUID

                ? crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()

                : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();

            reference = `RR-${random}`;

        } while (bookings.some(booking => booking.reference === reference));

        return reference;

    }
 
    bookingForm.addEventListener("submit", event => {

        event.preventDefault();

        if (!validatePassenger()) {

            if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("booking_validation_rejected");

            return;

        }

        if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("valid_booking_attempt", { seats: selectedSeats.length });
 
        const passengerRating = Number(document.getElementById("passenger-rating")?.value || 0);

        const boardingPoint = document.getElementById("boarding-point")?.value || "";

        const dropPoint = document.getElementById("drop-point")?.value || "";

        const passengers = selectedSeats.map(seat => {

            const details = passengerDetails.get(seat);

            return { seat, name: details.name.trim(), age: Number(details.age), gender: details.gender };

        });

        const passenger = {

            ...passengers[0],

            mobile: document.getElementById("passenger-mobile").value.trim(),

            email: document.getElementById("passenger-email").value.trim(),

            rating: passengerRating >= 1 && passengerRating <= 5 ? passengerRating : null

        };

        const bookings = readBookings();

        const ticketSubtotal = selectedSeats.length * selectedBus.price;

        const booking = {

            reference: createReference(),

            busId: selectedBus.id,

            operator: selectedBus.name,

            route: `${selectedBus.from} to ${selectedBus.to}`,

            origin: selectedBus.from,

            destination: selectedBus.to,

            journeyDate: selectedDate,

            boardingPoint,

            dropPoint,

            departure: selectedBus.departure,

            arrival: selectedBus.arrival,

            seats: [...selectedSeats],

            farePerSeat: selectedBus.price,

            ticketSubtotal,

            serviceFee: SERVICE_FEE,

            totalFare: ticketSubtotal + SERVICE_FEE,

            passenger,

            passengers,

            status: "Confirmed",

            createdAt: new Date().toISOString()

        };

        bookings.push(booking);

        if (!writeBookings(bookings)) return;
 
        try {

            localStorage.setItem(SEAT_STATE_KEY, JSON.stringify(readBookings().filter(booking =>

                booking.status === "Confirmed" && booking.busId === selectedBus.id && booking.journeyDate === selectedDate

            ).map(booking => ({ busId: booking.busId, journeyDate: booking.journeyDate, seats: [...booking.seats], gender: booking.passenger?.gender || "Mixed" }))));

        } catch (_) {}

        renderConfirmation(booking);

        renderHistory();

        if (window.RouteRideApp) window.RouteRideApp.refreshBusDirectory();

        if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("booking_success", { reference: booking.reference, seats: booking.seats.length, fare: booking.totalFare, outcome: "success" });

    });
 
    function renderConfirmation(booking) {

        confirmation.replaceChildren();

        const title = document.createElement("h3");

        title.textContent = "Booking Confirmed";

        confirmation.appendChild(title);

        const fields = [

            ["Booking reference", booking.reference], ["Operator", booking.operator], ["Route", booking.route],

            ["Journey date", booking.journeyDate], ["Boarding point", booking.boardingPoint], ["Drop-off point", booking.dropPoint], ["Departure", booking.departure], ["Arrival", booking.arrival],

            ["Selected seats", booking.seats.join(", ")],

            ["Passengers", (booking.passengers || [booking.passenger]).filter(Boolean).map(item => `Seat ${item.seat}: ${item.name}, age ${item.age}, ${item.gender}`).join("; ")],

            ["Mobile number", booking.passenger.mobile], ["Email", booking.passenger.email || "Not provided"],

            ["Passenger rating", booking.passenger.rating ? `${booking.passenger.rating}/5` : "Not rated"],

            ["Status", booking.status], ["Ticket subtotal", `₹${Number(booking.ticketSubtotal ?? booking.totalFare).toLocaleString("en-IN")}`],

            ["Service fee", `₹${Number(booking.serviceFee || 0).toLocaleString("en-IN")}`],

            ["Total fare", `₹${Number(booking.totalFare).toLocaleString("en-IN")}`]

        ];

        fields.forEach(([label, value]) => {

            const row = document.createElement("p");

            const strong = document.createElement("strong");

            strong.textContent = `${label}: `;

            row.appendChild(strong);

            row.appendChild(document.createTextNode(value));

            confirmation.appendChild(row);

        });

        const actions = document.createElement("div");

        actions.className = "confirmation-actions";

        const bookingsButton = document.createElement("a");

        bookingsButton.href = "#bookings";

        bookingsButton.className = "btn";

        bookingsButton.textContent = "View My Bookings";

        const anotherButton = document.createElement("button");

        anotherButton.type = "button";

        anotherButton.className = "btn secondary-btn";

        anotherButton.textContent = "Book Another";

        anotherButton.addEventListener("click", () => {

            bookingForm.reset();

            selectedSeats = [];

            openSeatSelection(selectedBus, selectedDate);

        });

        actions.append(bookingsButton, anotherButton);

        confirmation.appendChild(actions);

    }
 
    function renderHistory() {

        historyContainer.replaceChildren();

        const bookings = readBookings();

        if (!bookings.length) {

            historyContainer.appendChild(document.createElement("p")).textContent = "No saved bookings yet.";

            return;

        }

        bookings.slice().reverse().forEach(booking => {

            const card = document.createElement("article");

            card.className = booking.status === "Cancelled" ? "booking-card cancelled-booking" : "booking-card";

            card.dataset.reference = booking.reference;

            const title = document.createElement("h3");

            title.textContent = booking.reference;

            card.appendChild(title);
 
            const details = [

                ["Operator", booking.operator], ["Journey date", booking.journeyDate], ["Route", booking.route],

                ["Seats", Array.isArray(booking.seats) ? booking.seats.join(", ") : ""],

                ["Fare", `₹${Number(booking.totalFare || 0).toLocaleString("en-IN")}`], ["Status", booking.status]

            ];

            details.forEach(([label, value]) => {

                const p = document.createElement("p");

                const strong = document.createElement("strong");

                strong.textContent = `${label}: `;

                p.append(strong, document.createTextNode(value));

                card.appendChild(p);

            });
 
            const actions = document.createElement("div");

            actions.className = "booking-actions";
 
            const view = document.createElement("button");

            view.type = "button";

            view.className = "btn secondary-btn";

            view.textContent = "View Details";

            view.setAttribute("aria-expanded", "false");
 
            const detailPanel = document.createElement("div");

            detailPanel.className = "booking-details";

            detailPanel.hidden = true;
 
            const detailFields = [

                ["Booking reference", booking.reference],

                ["Operator", booking.operator],

                ["Route", booking.route || `${booking.origin || ""} to ${booking.destination || ""}`],

                ["Journey date", booking.journeyDate],

                ["Departure", booking.departure || "Not available"],

                ["Arrival", booking.arrival || "Not available"],

                ["Seats", Array.isArray(booking.seats) ? booking.seats.join(", ") : ""],

                ["Fare per seat", `₹${Number(booking.farePerSeat || 0).toLocaleString("en-IN")}`],

                ["Service fee", `₹${Number(booking.serviceFee || 0).toLocaleString("en-IN")}`],

                ["Total fare", `₹${Number(booking.totalFare || 0).toLocaleString("en-IN")}`],

                ["Passengers", (booking.passengers || [booking.passenger]).filter(Boolean).map(item => `Seat ${item.seat}: ${item.name}, age ${item.age}, ${item.gender}`).join("; ") || "Not available"],

                ["Mobile number", booking.passenger && booking.passenger.mobile ? booking.passenger.mobile : "Not available"],

                ["Email", booking.passenger && booking.passenger.email ? booking.passenger.email : "Not provided"],

                ["Passenger rating", booking.passenger && booking.passenger.rating ? `${booking.passenger.rating}/5` : "Not rated"],

                ["Status", booking.status]

            ];

            if (booking.cancelledAt) detailFields.push(["Cancelled at", booking.cancelledAt]);
 
            detailFields.forEach(([label, value]) => {

                const p = document.createElement("p");

                const strong = document.createElement("strong");

                strong.textContent = `${label}: `;

                p.append(strong, document.createTextNode(value));

                detailPanel.appendChild(p);

            });
 
            view.addEventListener("click", () => {

                const willOpen = detailPanel.hidden;

                detailPanel.hidden = !willOpen;

                view.setAttribute("aria-expanded", String(willOpen));

                view.textContent = willOpen ? "Hide Details" : "View Details";

            });

            actions.appendChild(view);
 
            if (booking.status === "Confirmed") {

                const cancel = document.createElement("button");

                cancel.type = "button";

                cancel.className = "cancel-btn";

                cancel.textContent = "Cancel Booking";

                cancel.addEventListener("click", () => cancelBooking(booking.reference));

                actions.appendChild(cancel);

            }
 
            card.appendChild(actions);

            card.appendChild(detailPanel);

            historyContainer.appendChild(card);

        });

    }
 
    function cancelBooking(reference) {

        const bookings = readBookings();

        const booking = bookings.find(item => item.reference === reference);

        if (!booking || booking.status !== "Confirmed") return;

        if (!window.confirm(`Cancel booking ${reference}? This will release only the seats in this booking.`)) return;

        booking.status = "Cancelled";

        booking.cancelledAt = new Date().toISOString();

        if (!writeBookings(bookings)) return;

        renderHistory();

        if (window.RouteRideTelemetry) window.RouteRideTelemetry.event("booking_cancelled", { reference });

        storageMessage.textContent = `Booking ${reference} was cancelled. Its seats are available again.`;

        if (window.RouteRideApp) window.RouteRideApp.refreshBusDirectory();

    }
 
    function updatePassengerDetails(event) {

        const input = event.target.closest("[data-passenger-seat]");

        if (!input) return;

        const seat = Number(input.dataset.passengerSeat);

        const details = passengerDetails.get(seat);

        if (!details) return;

        details[input.dataset.passengerField] = input.value;

        if (input.dataset.passengerField === "gender") refreshSeatMap();

    }

    bookingForm.addEventListener("input", updatePassengerDetails);

    bookingForm.addEventListener("change", updatePassengerDetails);
 
    window.RouteRideBooking = {

        openSeatSelection,

        availableSeats,

        readBookings,

        cancelBooking,

        renderHistory

    };
 
    localStorage.setItem(RELEASE_KEY, RELEASE_VERSION);

    renderHistory();

})();

 