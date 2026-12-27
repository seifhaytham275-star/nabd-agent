import { googleConfigured } from "@/lib/google";
import type { IntegrationAdapter } from "./types";

const adapters: IntegrationAdapter[] = [
  {
    id: "google",
    label: "Google Workspace",
    description: "Gmail, Calendar, and Drive using one OAuth connection.",
    capabilities: ["read", "send", "calendar", "files"],
    configured: googleConfigured
  }
];

export function listIntegrationAdapters() {
  return adapters.map(({ configured, ...adapter }) => ({
    ...adapter,
    configured: configured()
  }));
}

export function getIntegrationAdapter(id: string) {
  return adapters.find((adapter) => adapter.id === id) ?? null;
}
