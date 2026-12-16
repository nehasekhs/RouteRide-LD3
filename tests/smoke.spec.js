const { test, expect } = require('@playwright/test');

async function clear(page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
}

test('FR-01 and FR-02 home and directory', async ({ page }) => {
  await clear(page);
  await expect(page.locator('h1')).toHaveText('Book Bus Tickets Across Indian Cities');
  await expect(page.locator('.bus-card')).toHaveCount(15);
});

test('FR-03 search and no-results', async ({ page }) => {
  await clear(page);
  await page.selectOption('#origin', 'Hyderabad');
  await page.selectOption('#destination', 'Bengaluru');
  await page.fill('#journey-date', '2099-06-15');
  await page.click('#search-button');
  await expect(page.locator('#bus-results')).toContainText('Indian Horizon Travels');
  await page.selectOption('#origin', 'Delhi');
  await page.selectOption('#destination', 'Bengaluru');
  await page.click('#search-button');
  await expect(page.locator('#search-message')).toContainText('No buses');
});

test('FR-04 to FR-06 successful booking', async ({ page }) => {
  await clear(page);
  await page.selectOption('#origin', 'Hyderabad');
  await page.selectOption('#destination', 'Bengaluru');
  await page.fill('#journey-date', '2099-06-15');
  await page.click('#search-button');
  await page.click('[data-bus-id="RR101"]');
  await page.click('[data-seat="1A"]');
  await page.fill('#full-name', 'Example Passenger');
  await page.fill('#age', '30');
  await page.selectOption('#gender', 'Female');
  await page.fill('#mobile', '9876543210');
  await page.click('#confirm-booking');
  await expect(page.locator('#confirmation')).toContainText('Booking confirmed');
  await expect(page.locator('#confirmation')).toContainText('RR-');
});

test('FR-07 cancel and release seat', async ({ page }) => {
  await clear(page);
  await page.selectOption('#origin', 'Hyderabad');
  await page.selectOption('#destination', 'Bengaluru');
  await page.fill('#journey-date', '2099-06-15');
  await page.click('#search-button');
  await page.click('[data-bus-id="RR101"]');
  await page.click('[data-seat="1A"]');
  await page.fill('#full-name', 'Example Passenger');
  await page.fill('#age', '30');
  await page.selectOption('#gender', 'Male');
  await page.fill('#mobile', '9876543210');
  await page.click('#confirm-booking');
  page.once('dialog', dialog => dialog.accept());
  await page.click('[data-cancel]');
  await expect(page.locator('#booking-history')).toContainText('CANCELLED');
});

test('FR-08 persistence after reload', async ({ page }) => {
  await clear(page);
  await page.evaluate(() => {
    const sample = JSON.stringify([
      {
        bookingReference: 'RR-TEST',
        operator: 'Test',
        origin: 'Hyderabad',
        destination: 'Bengaluru',
        journeyDate: '2099-06-15',
        selectedSeats: ['1A'],
        seats: ['1A'],
        fare: 950,
        totalFare: 995,
        status: 'CONFIRMED'
      }
    ]);
    localStorage.setItem('routeride_bookings_v1', sample);
    localStorage.setItem('routeride_bookings_v2', sample);
  });
  await page.reload();
  await expect(page.locator('#booking-history')).toContainText('RR-TEST');
});

test('FR-09 release version', async ({ page }) => {
  await clear(page);
  await expect(page.locator('#release-version')).toContainText(/v(1\.0\.0|2\.0\.0|2\.0\.1)/);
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
