import { useEffect, useRef, useState } from "react";

function extractUpdates(rawData) {
  if (!rawData) return [];

  const parsed = JSON.parse(rawData);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.updates)) return parsed.updates;
    if (
      parsed.roomId ||
      (parsed.hostel_name !== undefined && parsed.room_no !== undefined)
    ) {
      return [parsed];
    }
  }
  return [];
}

// Subscribe to live room updates over SSE
export function useRoomUpdatesSSE({
  url,
  enabled = true,
  onRoomUpdates,
  onReconnect,
} = {}) {
  const [connectionStatus, setConnectionStatus] = useState("idle");
  const onRoomUpdatesRef = useRef(onRoomUpdates);
  const onReconnectRef = useRef(onReconnect);

  // Keep latest callbacks in refs to avoid reconnecting EventSource on re-render
  useEffect(() => {
    onRoomUpdatesRef.current = onRoomUpdates;
  }, [onRoomUpdates]);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") {
      setConnectionStatus("idle");
      return undefined;
    }

    const sseUrl =
      url || import.meta.env.VITE_SSE_URL || "http://localhost:5001/events";

    let hasConnectedOnce = false;
    setConnectionStatus("connecting");

    const eventSource = new EventSource(sseUrl);

    const handleOpen = () => {
      setConnectionStatus("connected");
      // Only re-sync on reconnect; initial load already fetches room data
      if (hasConnectedOnce) {
        onReconnectRef.current?.();
      } else {
        hasConnectedOnce = true;
      }
    };

    const handlePayload = (event) => {
      try {
        const updates = extractUpdates(event.data);
        if (updates.length > 0) {
          onRoomUpdatesRef.current?.(updates);
        }
      } catch (err) {
        console.error("Failed to parse SSE room update:", err);
      }
    };

    const handleError = () => {
      setConnectionStatus("reconnecting");
    };

    eventSource.addEventListener("open", handleOpen);
    eventSource.addEventListener("room_update", handlePayload);
    eventSource.onmessage = handlePayload;
    eventSource.onerror = handleError;

    return () => {
      eventSource.removeEventListener("open", handleOpen);
      eventSource.removeEventListener("room_update", handlePayload);
      eventSource.onmessage = null;
      eventSource.onerror = null;
      eventSource.close();
    };
  }, [url, enabled]);

  return { connectionStatus };
}
