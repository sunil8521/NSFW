import { MongoClient, Db, type MongoClientOptions } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
  throw new Error("Missing MONGODB_URI in environment variables (.env)");
}

const options: MongoClientOptions = {
  maxPoolSize: 20,
  serverSelectionTimeoutMS: 15000,
  socketTimeoutMS: 30000,
};

declare global {
  var _mongoClient: MongoClient | undefined;
}

const client = globalThis._mongoClient ?? new MongoClient(uri, options);
globalThis._mongoClient = client;

export const mongoClient: MongoClient = client;
export const mongoDb: Db = client.db("zpo");

export default client;
