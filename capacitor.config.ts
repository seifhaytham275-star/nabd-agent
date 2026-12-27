import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = { appId: "com.nabd.agent", appName: "Nabd Agent", webDir: "out", server: process.env.NABD_SERVER_URL ? { url: process.env.NABD_SERVER_URL, cleartext: false } : undefined, android: { allowMixedContent: false } };
export default config;
