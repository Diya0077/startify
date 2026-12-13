import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers(),
}));

let mongoServer: MongoMemoryServer | null = null;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-with-at-least-32-characters-long";
  process.env.RAZORPAY_KEY_ID = "rzp_test_startify123";
  process.env.RAZORPAY_KEY_SECRET = "test_razorpay_secret_key";
  process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_key";
  process.env.IMAGEKIT_PUBLIC_KEY = "public_test_key";
  process.env.IMAGEKIT_PRIVATE_KEY = "private_test_key";
  process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/startifytest";

  mongoServer = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongoServer.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
