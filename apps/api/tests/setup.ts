// Test environment defaults. Integration tests that need a real database
// (e.g. tenant isolation) read DATABASE_URL from the environment / CI service.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://workproof:workproof@localhost:5432/workproof_test';
process.env.SESSION_SECRET ??= 'test-secret-test-secret-test-secret-123';
