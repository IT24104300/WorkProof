// Test environment defaults. Integration tests that need a real database
// (e.g. tenant isolation) read DATABASE_URL from the environment / CI service.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://workproof:workproof@localhost:5432/workproof_test';
process.env.SESSION_SECRET ??= 'test-secret-test-secret-test-secret-123';
// Emails are kept in memory so tests can follow verification and reset links.
process.env.EMAIL_TRANSPORT ??= 'memory';
process.env.APP_URL ??= 'http://localhost:3000';
process.env.RATE_LIMIT_SCALE ??= '1000';
