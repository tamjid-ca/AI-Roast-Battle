import "server-only";
import { MongoClient } from "mongodb";
import { getServerEnv } from "@/lib/env";

const globalForMongoClient = globalThis as typeof globalThis & {
  __mongoClientPromise?: Promise<MongoClient>;
};

/** Return a cached native MongoClient promise for @auth/mongodb-adapter. */
export function getMongoClientPromise(): Promise<MongoClient> {
  if (!globalForMongoClient.__mongoClientPromise) {
    const { MONGODB_URI } = getServerEnv();
    const client = new MongoClient(MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    globalForMongoClient.__mongoClientPromise = client.connect().catch((err) => {
      globalForMongoClient.__mongoClientPromise = undefined;
      throw err;
    });
  }

  return globalForMongoClient.__mongoClientPromise;
}
