import { useEffect, useState } from "react";
import { getWebSocketTicket } from "../api/rooms";

const WS_URL =
  import.meta.env.VITE_WS_URL ||
  "ws://127.0.0.1:1234";

const HTTP_URL = WS_URL
  .replace(/^ws:/, "http:")
  .replace(/^wss:/, "https:")
  .replace(/\/+$/, "");

export default function useSaveStatus(
  roomId,
  connectionStatus,
  synced
) {
  const [saveStatus, setSaveStatus] =
    useState("waiting");

  useEffect(() => {
    if (connectionStatus !== "connected") {
      setSaveStatus("disconnected");
      return;
    }

    if (!roomId || !synced) {
      setSaveStatus("waiting");
      return;
    }

    let disposed = false;
    let timer = null;
    let ticket = null;
    let expiresAt = 0;

    setSaveStatus("waiting");

    async function refreshTicket() {
      const data = await getWebSocketTicket(roomId);

      ticket = data.ticket;

      expiresAt =
        Date.now() +
        (data.expires_in || 60) * 1000 -
        10000;
    }

    async function fetchSaveStatus() {
      if (disposed) return;

      try {
        if (!ticket || Date.now() >= expiresAt) {
          await refreshTicket();
        }

        if (disposed) return;

        const response = await fetch(
          `${HTTP_URL}/save-status/${encodeURIComponent(roomId)}`,
          {
            headers: {
              Authorization: `Bearer ${ticket}`
            },
            cache: "no-store",
            signal: AbortSignal.timeout(5000)
          }
        );

        if (response.status === 401) {
          ticket = null;
          throw new Error("Ticket expired");
        }

        if (!response.ok) {
          throw new Error("Status API unavailable");
        }

        const data = await response.json();

        if (!disposed) {
          setSaveStatus(data.status);
        }

      } catch (error) {
        if (!disposed) {
          setSaveStatus("unavailable");
        }

      } finally {
        if (!disposed) {
          timer = setTimeout(fetchSaveStatus, 1000);
        }
      }
    }

    fetchSaveStatus();

    return () => {
      disposed = true;
      clearTimeout(timer);
    };

  }, [roomId, connectionStatus, synced]);

  return saveStatus;
}