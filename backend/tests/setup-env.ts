import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";

process.env.NODE_ENV = "test";
process.env.PORT = "3000";
process.env.BASE_URL = "http://localhost:3000";
process.env.CORS_ORIGIN = "http://localhost:8100";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://test:test@127.0.0.1:5432/inspectaapp_test";
process.env.JWT_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_EXPIRES_IN = "1h";
process.env.USER_CREATION_KEY = "test-only-admin-key";
process.env.INSPECTION_CODE_PREFIX = "3330";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `inspectaapp-tests-${randomUUID()}`);
process.env.MAX_FILE_SIZE = String(5 * 1024 * 1024);
