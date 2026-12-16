// RouteRide v1.0.0 - isolated browser telemetry

(() => {

    "use strict";
 
    const collectorUrl = "";
 
    function send(payload) {

        if (!collectorUrl) return;

        try {

            if (navigator.sendBeacon) {

                navigator.sendBeacon(collectorUrl, JSON.stringify(payload));

            } else {

                fetch(collectorUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true }).catch(() => {});

            }

        } catch (_) {}

    }
 
    function event(name, attributes = {}) {

        send({ type: "event", name, attributes, timestamp: new Date().toISOString() });

    }
 
    function error(errorObject) {

        send({ type: "error", message: String(errorObject && errorObject.message ? errorObject.message : errorObject), timestamp: new Date().toISOString() });

    }
 
    window.RouteRideTelemetry = { event, error };
 
    if (window.PerformanceObserver) {

        try {

            const observer = new PerformanceObserver(entries => {

                event("performance", { navigation: entries.getEntries().length });

            });

            observer.observe({ type: "navigation", buffered: true });

        } catch (_) {}

    }
 
    window.addEventListener("error", eventObject => error(eventObject.error || eventObject.message));

})();

 