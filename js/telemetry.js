// RouteRide v1.0.0 - isolated browser telemetry

(() => {
    "use strict";

    const endpoint = document.querySelector('meta[name="routeride-otlp-endpoint"]')?.content.trim().replace(/\/$/, "") || "";
    const release = document.querySelector(".release-meta span")?.textContent.trim() || "unknown";
    const eventCounts = new Map();
    const sessionId = randomHex(8);
    const metricStartTime = String(BigInt(Date.now()) * 1000000n);

    function randomHex(byteCount) {
        const bytes = new Uint8Array(byteCount);
        crypto.getRandomValues(bytes);
        return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
    }

    function toOtlpValue(value) {
        if (typeof value === "boolean") return { boolValue: value };
        if (typeof value === "number" && Number.isInteger(value)) return { intValue: String(value) };
        if (typeof value === "number") return { doubleValue: value };
        return { stringValue: typeof value === "string" ? value : JSON.stringify(value) };
    }

    function attributes(values) {
        return Object.entries(values).map(([key, value]) => ({ key, value: toOtlpValue(value) }));
    }

    function post(path, payload) {
        if (!endpoint) return;
        fetch(`${endpoint}${path}`, {
            method: "POST",
            mode: "cors",
            credentials: "omit",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            keepalive: true
        }).catch(() => {});
    }

    function sendMetrics(name, values = {}) {
        if (!endpoint) return;

        const key = `${name}:${values.outcome || "none"}`;
        const count = (eventCounts.get(key) || 0) + 1;
        eventCounts.set(key, count);

        const now = String(BigInt(Date.now()) * 1000000n);
        const pointAttributes = attributes({ "event.name": name, ...values });
        const metrics = [{
            name: "routeride_browser_events",
            description: "Browser workflow event totals",
            unit: "{event}",
            sum: {
                dataPoints: [{
                    attributes: pointAttributes,
                    startTimeUnixNano: metricStartTime,
                    timeUnixNano: now,
                    asInt: String(count)
                }],
                aggregationTemporality: 2,
                isMonotonic: true
            }
        }];

        if (name === "page_load" && Number.isFinite(values.load_ms)) {
            metrics.push({
                name: "routeride_page_load_duration_milliseconds",
                description: "Browser navigation load duration",
                unit: "ms",
                gauge: {
                    dataPoints: [{
                        attributes: pointAttributes,
                        timeUnixNano: now,
                        asDouble: values.load_ms
                    }]
                }
            });
        }

        post("/v1/metrics", {
            resourceMetrics: [{
                resource: {
                    attributes: attributes({
                        "service.name": "routeride-web",
                        "service.version": release
                    })
                },
                scopeMetrics: [{ scope: { name: "routeride.browser" }, metrics }]
            }]
        });
    }

    function emit(name, values = {}, severity = 9) {
        if (!endpoint) return;

        sendMetrics(name, values);

        const now = BigInt(Date.now()) * 1000000n;
        const timestamp = String(now);
        const eventValues = { ...values, "event.name": name, "event.domain": "routeride", "browser.session.id": sessionId };
        const resource = {
            attributes: attributes({
                "service.name": "routeride-web",
                "service.version": release,
                "loki.resource.labels": "service.name, service.version"
            })
        };

        post("/v1/logs", {
            resourceLogs: [{
                resource,
                scopeLogs: [{
                    scope: { name: "routeride.browser" },
                    logRecords: [{
                        timeUnixNano: timestamp,
                        severityNumber: severity,
                        severityText: severity >= 17 ? "ERROR" : "INFO",
                        body: { stringValue: JSON.stringify({ name, ...values }) },
                        attributes: attributes({
                            ...eventValues,
                            "loki.attribute.labels": "event.name, event.domain, outcome"
                        })
                    }]
                }]
            }]
        });

        post("/v1/traces", {
            resourceSpans: [{
                resource,
                scopeSpans: [{
                    scope: { name: "routeride.browser" },
                    spans: [{
                        traceId: randomHex(16),
                        spanId: randomHex(8),
                        name,
                        kind: 1,
                        startTimeUnixNano: timestamp,
                        endTimeUnixNano: String(now + 1000000n),
                        attributes: attributes(eventValues),
                        status: { code: severity >= 17 ? 2 : 1 }
                    }]
                }]
            }]
        });
    }

    function event(name, values = {}) {
        emit(name, values);
    }

    function error(errorObject) {
        emit("javascript_exception", {
            message: String(errorObject?.message || errorObject),
            filename: errorObject?.filename || ""
        }, 17);
    }

    window.RouteRideTelemetry = { event, error };

    window.addEventListener("error", eventObject => error(eventObject.error || eventObject.message));
    window.addEventListener("unhandledrejection", eventObject => error(eventObject.reason));
    window.addEventListener("load", () => {
        const navigation = performance.getEntriesByType("navigation")[0];
        if (!navigation) return;
        event("page_load", {
            load_ms: Math.round(navigation.loadEventEnd),
            dom_content_loaded_ms: Math.round(navigation.domContentLoadedEventEnd)
        });
    }, { once: true });
})();

 