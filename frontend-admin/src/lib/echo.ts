import Echo from "laravel-echo";
import Pusher from "pusher-js";

interface PublicReverbSettings {
  reverb_enabled?: string;
  reverb_key?: string;
  reverb_host?: string;
  reverb_port?: string;
  reverb_scheme?: string;
}

let echoInstance: Echo<"reverb"> | null = null;
let initPromise: Promise<Echo<"reverb"> | null> | null = null;

export async function getAdminReverbEcho(): Promise<Echo<"reverb"> | null> {
  if (typeof window === "undefined") {
    return null;
  }
  if (echoInstance) {
    return echoInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const res = await fetch("/api/v1/settings", {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return null;

      const payload = (await res.json().catch(() => null)) as { settings?: PublicReverbSettings } | null;
      const settings = payload?.settings;
      const key = settings?.reverb_enabled === "1" ? (settings.reverb_key || "") : "";
      if (!key) return null;

      const host = window.location.hostname || settings?.reverb_host || "127.0.0.1";
      const parsedPort = Number(settings?.reverb_port || "8080");
      const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080;
      const forceTLS = settings?.reverb_scheme === "https";

      (window as unknown as { Pusher?: typeof Pusher }).Pusher = Pusher;

      echoInstance = new Echo({
        broadcaster: "reverb",
        key,
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS,
        enabledTransports: ["ws", "wss"],
        authorizer: (channel: { name: string }) => ({
          authorize: (
            socketId: string,
            callback: (error: Error | null, authData: { auth: string; channel_data?: string } | null) => void
          ) => {
            fetch("/api/v1/broadcasting/auth", {
              method: "POST",
              credentials: "include",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                "X-Newsup-Client": "admin",
              },
              body: JSON.stringify({
                socket_id: socketId,
                channel_name: channel.name,
              }),
            })
              .then(async (authRes) => {
                const data = (await authRes.json().catch(() => null)) as
                  | { auth?: string; channel_data?: string; message?: string }
                  | null;
                if (!authRes.ok || !data?.auth) {
                  throw new Error(data?.message || "WebSocket auth failed");
                }
                callback(null, { auth: data.auth, ...(data.channel_data ? { channel_data: data.channel_data } : {}) });
              })
              .catch((err) => {
                callback(err instanceof Error ? err : new Error("WebSocket auth failed"), null);
              });
          },
        }),
      });

      return echoInstance;
    } catch {
      return null;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}
