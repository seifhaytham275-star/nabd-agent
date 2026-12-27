import { createClient, type Client } from "@libsql/client";
import { mkdir } from "node:fs/promises";
import path from "node:path";

let clientPromise: Promise<Client> | undefined;

async function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const url = process.env.DATABASE_URL || "file:./data/nabd.db";
      if (url.startsWith("file:")) {
        const filePath = url.slice("file:".length);
        await mkdir(path.dirname(path.resolve(filePath)), { recursive: true });
      }
      return createClient({
        url,
        authToken: process.env.DATABASE_AUTH_TOKEN || undefined
      });
    })();
  }
  return clientPromise;
}

export async function db() {
  const client = await getClient();
  await client.batch([
    `CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS memories (id TEXT PRIMARY KEY, content TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, tool_name TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS integrations (provider TEXT PRIMARY KEY, account_email TEXT NOT NULL, refresh_token TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS integrations (provider TEXT PRIMARY KEY, account_email TEXT NOT NULL, refresh_token TEXT NOT NULL, updated_at TEXT NOT NULL)`
  ], "write");
  return client;
}

export function newId() {
  return crypto.randomUUID();
}
