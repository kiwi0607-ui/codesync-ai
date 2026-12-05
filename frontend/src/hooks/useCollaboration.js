import { useEffect, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { MonacoBinding } from "y-monaco";
import { getWebSocketTicket } from "../api/rooms";

const COLORS = [
  "#f87171",
  "#60a5fa",
  "#4ade80",
  "#fbbf24",
  "#c084fc",
  "#22d3ee",
];

export default function useCollaboration(
  editor,
  roomId,
  username
) {
  const [status, setStatus] = useState("connecting");
  const [users, setUsers] = useState([]);
  const [synced, setSynced] = useState(false);
  const [role, setRole] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editor || !roomId || !username) return;

    const model = editor.getModel();

    if (!model) return;

    let disposed = false;
    let provider = null;
    let binding = null;
    let reconnectTimer = null;
    let connecting = false;
    let retryDelay = 1000;

    setStatus("connecting");
    setSynced(false);
    setUsers([]);
    setError("");
    setRole(null);

    editor.updateOptions({ readOnly: true });

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("monaco");

    const color =
      COLORS[ydoc.clientID % COLORS.length];

    function updateUsers() {
      if (disposed || !provider) return;

      const states = Array.from(
        provider.awareness.getStates().entries()
      );

      setUsers(
        states
          .filter(([, state]) => state.user)
          .map(([clientId, state]) => ({
            id: clientId,
            ...state.user,
          }))
      );
    }

    function scheduleReconnect() {
      if (disposed || reconnectTimer) return;

      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectSecurely();
      }, retryDelay);

      retryDelay = Math.min(retryDelay * 2, 15000);
    }

    function handleStatus(event) {
      if (disposed) return;

      setStatus(event.status);

      if (event.status === "connected") {
        retryDelay = 1000;
        setError("");
      }

      if (event.status === "disconnected") {
        setSynced(false);
        editor.updateOptions({ readOnly: true });

        if (provider) {
          provider.disconnect();
        }

        scheduleReconnect();
      }
    }

    function handleSync(isSynced) {
      if (disposed) return;

      setSynced(isSynced);

      if (isSynced && provider) {
        editor.updateOptions({
          readOnly: provider.roomRole === "viewer",
        });
      }
    }

    async function connectSecurely() {
      if (disposed || connecting) return;

      connecting = true;
      setStatus("connecting");

      try {
        const data = await getWebSocketTicket(roomId);

        if (disposed) return;

        setRole(data.role);

        if (!["owner", "editor", "viewer"].includes(data.role)) {
          setStatus("disconnected");
          setError("Invalid room permissions.");
          return;
        }

        if (!provider) {
          provider = new WebsocketProvider(
            import.meta.env.VITE_WS_URL || "ws://127.0.0.1:1234",
            roomId,
            ydoc,
            {
              connect: false,
              disableBc: true,
              params: {
                ticket: data.ticket,
              },
            }
          );

          provider.roomRole = data.role;

          provider.awareness.setLocalStateField(
            "user",
            {
              name: username,
              color,
            }
          );

          provider.on("status", handleStatus);
          provider.on("sync", handleSync);

          provider.awareness.on(
            "change",
            updateUsers
          );

          binding = new MonacoBinding(
            ytext,
            model,
            new Set([editor]),
            provider.awareness
          );

          updateUsers();
        } else {
          provider.params = {
            ticket: data.ticket,
          };

          provider.roomRole = data.role;
        }

        provider.connect();

      } catch (err) {
        if (disposed) return;

        const responseStatus = err.response?.status;

        setStatus("disconnected");
        setSynced(false);

        editor.updateOptions({
          readOnly: true,
        });

        if (responseStatus === 401) {
          setError("Session expired. Please log in again.");
        } else if (
          responseStatus === 403 ||
          responseStatus === 404
        ) {
          setError("You do not have access to this room.");
        } else {
          setError("Unable to connect. Retrying...");
          scheduleReconnect();
        }
      } finally {
        connecting = false;
      }
    }

    connectSecurely();

    return () => {
      disposed = true;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }

      if (provider) {
        provider.off("status", handleStatus);
        provider.off("sync", handleSync);

        provider.awareness.off(
          "change",
          updateUsers
        );
      }

      if (binding) {
        binding.destroy();
      }

      if (provider) {
        provider.destroy();
      }

      ydoc.destroy();
    };
  }, [editor, roomId, username]);

  return {
    status,
    users,
    synced,
    role,
    error,
  };
}