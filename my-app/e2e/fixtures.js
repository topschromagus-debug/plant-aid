import { test as base, expect } from '@playwright/test';

// Every test runs with outbound email and third-party APIs blocked, so seeded
// (overdue) reminders can never send real emails from the test run.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(/\/api\/email(\?|$)/, (route) => route.abort());
    await context.route(/api\.resend\.com/, (route) => route.abort());
    await use(context);
  },
});
export { expect };
