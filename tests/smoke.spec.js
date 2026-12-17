const { test, expect } = require('@playwright/test');

async function clear(page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
}

async function searchRoute(page, destination = 'Bangalore') {
  await expect(page.locator('#from option[value="Hyderabad"]')).toHaveCount(1);
  await page.selectOption('#from', 'Hyderabad');
  if (destination !== 'Bangalore') {
    await page.locator('#to').evaluate((select, value) => {
      select.add(new Option(value, value));
    }, destination);
  }
  await page.selectOption('#to', destination);
  await page.fill('#journey-date', '2099-06-15');
  await page.locator('#search-form button[type="submit"]').click();
}

async function bookSeat(page) {
  await searchRoute(page);
  await page.locator('.bus-card[data-bus-id="BUS013"] button').click();
  await page.locator('#seat-map [data-seat-number="1"]').click();
  await page.fill('#passenger-name-1', 'Example Passenger');
  await page.fill('#passenger-age-1', '30');
  await page.selectOption('#passenger-gender-1', 'Female');
  await page.fill('#passenger-mobile', '9876543210');
  await page.selectOption('#boarding-point', { index: 1 });
  await page.selectOption('#drop-point', { index: 1 });
  await page.locator('#booking-form button[type="submit"]').click();
}

test('FR-01 and FR-02 home and directory', async ({ page }) => {
  await clear(page);
  await expect(page.locator('h1')).toHaveText('Book Bus Tickets Across Indian Cities');
  await expect(page.locator('.bus-card')).toHaveCount(15);
});

test('FR-03 search and no-results', async ({ page }) => {
  await clear(page);
  await searchRoute(page);
  await expect(page.locator('#bus-list')).toContainText('RouteRide Hyderabad Flyer');
  await searchRoute(page, 'Pune');
  await expect(page.locator('#search-message')).toContainText('No buses');
});

test('FR-04 to FR-06 successful booking', async ({ page }) => {
  await clear(page);
  await bookSeat(page);
  await expect(page.locator('#booking-confirmation')).toContainText('Booking Confirmed');
  await expect(page.locator('#booking-confirmation')).toContainText('RR-');
});

test('FR-07 cancel and release seat', async ({ page }) => {
  await clear(page);
  await bookSeat(page);
  await expect(page.locator('.bus-card[data-bus-id="BUS013"] .available-seats')).toContainText('28 seats available');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('.booking-card[data-reference] .cancel-btn').click();
  await expect(page.locator('#booking-history')).toContainText('Cancelled');
  await expect(page.locator('.bus-card[data-bus-id="BUS013"] .available-seats')).toContainText('29 seats available');
});

test('FR-08 persistence after reload', async ({ page }) => {
  await clear(page);
  await page.evaluate(() => {
    const sample = JSON.stringify([
      {
        reference: 'RR-TEST',
        busId: 'BUS013',
        operator: 'RouteRide Hyderabad Flyer',
        route: 'Hyderabad to Bangalore',
        origin: 'Hyderabad',
        destination: 'Bangalore',
        journeyDate: '2099-06-15',
        seats: [1],
        totalFare: 980,
        status: 'Confirmed'
      }
    ]);
    localStorage.setItem('routeride_bookings_v1', sample);
  });
  await page.reload();
  await expect(page.locator('#booking-history')).toContainText('RR-TEST');
});

test('FR-09 release version', async ({ page }) => {
  await clear(page);
  await expect(page.locator('.release-meta')).toContainText('v1.0.0');
});

for (const [name, width, height] of [
  ['mobile', 375, 667],
  ['tablet', 768, 1024],
  ['desktop', 1440, 900]
]) {
  test(`FR-10 ${name} no overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await clear(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
}
