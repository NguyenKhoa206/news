import Echo from "laravel-echo";
import Pusher from "pusher-js";

export interface ReverbConfig {
  key: string;
  host?: string;
  port?: number;
  scheme?: string;
}

let echoInstance: Echo<"reverb"> | null = null;
let activeSignature = "";

export function getUserReverbEcho(config: ReverbConfig): Echo<"reverb"> | null {
  if (typeof window === "undefined" || !config.key) {
    return null;
  }

  const host = window.location.hostname || config.host || "127.0.0.1";
  const port = config.port || 8080;
  const scheme = config.scheme || "http";
  const signature = `${config.key}|${host}|${port}|${scheme}`;

  if (echoInstance && activeSignature === signature) {
    return echoInstance;
  }

  if (echoInstance) {
    echoInstance.disconnect();
    echoInstance = null;
  }

  (window as unknown as { Pusher?: typeof Pusher }).Pusher = Pusher;

  echoInstance = new Echo({
    broadcaster: "reverb",
    key: config.key,
    wsHost: host,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === "https",
    enabledTransports: ["ws", "wss"],
  });
  activeSignature = signature;

  return echoInstance;
}
