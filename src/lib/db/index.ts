import { createClient, type Client } from "@libsql/client";

let clientPromise: Promise<Client> | undefined;

function databaseConfig() {
  const url = process.env.DATABASE_URL?.trim();
  const token = process.env.DATABASE_AUTH_TOKEN?.trim();

  if (!url) {
    throw new Error(
      "Persistent database is not configured. Set DATABASE_URL and DATABASE_AUTH_TOKEN in Vercel. Use a hosted Turso/libSQL database; local file storage is development-only."
    );
  }

  const isLocalFile = url.startsWith("file:");
  if (process.env.NODE_ENV === "production" && isLocalFile) {
    throw new Error(
      "Refusing to use temporary/local SQLite storage in production. Configure a hosted Turso/libSQL DATABASE_URL."
    );
  }
  if (!isLocalFile && !token) {
    throw new Error("DATABASE_AUTH_TOKEN is required for a hosted libSQL database.");
  }

  return { url, authToken: token || undefined };
}

async function getClient(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = Promise.resolve().then(() => {
      const config = databaseConfig();
      return createClient(config);
    }).catch((error) => {
      clientPromise = undefined;
      throw error;
    });
  }
  return clientPromise;
}

const schema = [
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)`,
  `CREATE TABLE IF NOT EXISTS memories (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at)`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at)`,
  `CREATE TABLE IF NOT EXISTS approvals (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tool_name TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS integrations (
    provider TEXT PRIMARY KEY,
    account_email TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS oauth_states (
    state TEXT PRIMARY KEY,
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS meeting_messages (
    id TEXT PRIMARY KEY,
    room TEXT NOT NULL CHECK (room IN ('team','hq')),
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_meeting_messages_room_created ON meeting_messages(room, created_at)`,
  `CREATE TABLE IF NOT EXISTS composio_tool_runs (id TEXT PRIMARY KEY, agent TEXT NOT NULL, tool_slug TEXT NOT NULL, status TEXT NOT NULL, log_id TEXT, result_json TEXT, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_composio_tool_runs_created ON composio_tool_runs(created_at)`
];

let migrationPromise: Promise<void> | undefined;

export async function db(): Promise<Client> {
  const client = await getClient();
  if (!migrationPromise) {
    migrationPromise = client.batch(schema, "write").then(() => undefined).catch((error) => {
      migrationPromise = undefined;
      throw new Error(
        `Database schema initialization failed: ${error instanceof Error ? error.message : "unknown database error"}`
      );
    });
  }
  await migrationPromise;
  return client;
}

export function newId(): string {
  return crypto.randomUUID();
}
