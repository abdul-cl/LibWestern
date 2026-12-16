// Vercel runs in UTC; run tests in UTC so any local-zone leak shows up.
process.env.TZ = 'UTC';
