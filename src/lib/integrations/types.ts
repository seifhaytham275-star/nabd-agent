export type IntegrationCapability = "read" | "write" | "send" | "calendar" | "files";

export interface IntegrationAdapter {
  id: string;
  label: string;
  description: string;
  capabilities: IntegrationCapability[];
  configured(): boolean;
}

