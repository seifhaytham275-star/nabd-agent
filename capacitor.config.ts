import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.nabd.agent",
  appName: "Nabd Agent",
  webDir: "out",
  android: { allowMixedContent: false }
};

export default config;
