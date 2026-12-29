import { googleConfigured } from "@/lib/google";
import type { IntegrationAdapter } from "./types";

const adapters: IntegrationAdapter[] = [
  {
    id: "composio",
    label: "Composio Integration Gateway",
    description: "Live catalog, hosted authorization, and connected-account status through Composio.",
    capabilities: ["read", "write", "send", "calendar", "files"],
    configured: () => Boolean(process.env.COMPOSIO_API_KEY)
  },
  {
    id: "google-legacy",
    label: "Legacy Google OAuth",
    description: "Legacy direct Google connection; new integrations should use Composio.",
    capabilities: ["read", "send", "calendar", "files"],
    configured: googleConfigured
  }
];

export function listIntegrationAdapters() {
  return adapters.map(({ configured, ...adapter }) => ({ ...adapter, configured: configured() }));
}

export function getIntegrationAdapter(id: string) {
  return adapters.find((adapter) => adapter.id === id) ?? null;
}
