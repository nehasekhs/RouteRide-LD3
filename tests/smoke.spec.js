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

test('FR-03 bus type, fare filters, and departure sort', async ({ page }) => {
  await clear(page);
  await searchRoute(page);
  await page.selectOption('#bus-type-filter', 'AC Seater');
  await page.fill('#minimum-fare', '950');
  await page.fill('#maximum-fare', '1000');
  await page.selectOption('#bus-sort', 'departure');
  await expect(page.locator('.bus-card')).toHaveCount(1);
  await expect(page.locator('.bus-card')).toContainText('RouteRide Hyderabad Flyer');
});

test('FR-05 rejects identical routes and past dates', async ({ page }) => {
  await clear(page);
  await page.selectOption('#from', 'Hyderabad');
  await page.locator('#to').evaluate(select => select.add(new Option('Hyderabad', 'Hyderabad')));
  await page.selectOption('#to', 'Hyderabad');
  await page.fill('#journey-date', '2099-06-15');
  await page.locator('#search-form button[type="submit"]').click();
  await expect(page.locator('#search-message')).toContainText('cannot be the same');

  await page.selectOption('#to', 'Bangalore');
  await page.fill('#journey-date', '2020-01-01');
  await page.locator('#search-form button[type="submit"]').click();
  await expect(page.locator('#search-message')).toContainText("later than today's date");
});

test('FR-04 to FR-06 successful booking', async ({ page }) => {
  await clear(page);
  await bookSeat(page);
  await expect(page.locator('#booking-confirmation')).toContainText('Booking Confirmed');
  await expect(page.locator('#booking-confirmation')).toContainText('RR-');
  await expect(page.locator('#fare-subtotal')).toContainText('₹980');
  await expect(page.locator('#service-fee')).toContainText('₹49');
  await expect(page.locator('#fare-summary')).toContainText('₹1,029');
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

test('FR-05 prevents duplicate seats in the same browser', async ({ page }) => {
  await clear(page);
  await bookSeat(page);
  await page.locator('.bus-card[data-bus-id="BUS013"] button').click();
  await expect(page.locator('#seat-map [data-seat-number="1"]')).toBeDisabled();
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
  await expect(page.locator('.release-meta')).toContainText('v2.0.1');
});

test('FR-05 home page has no uncaught JavaScript exceptions', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await clear(page);
  await expect(page.locator('.bus-card')).toHaveCount(15);
  expect(pageErrors).toEqual([]);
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
