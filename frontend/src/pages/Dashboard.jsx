import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Code2,
  Plus,
  LogOut,
  FolderCode,
  Users,
  ArrowRight,
  RefreshCw,
  Clock,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import api from "../api/client";
import "./Dashboard.css";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [roomName, setRoomName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function loadRooms() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/rooms");
      setRooms(response.data);
    } catch {
      setError("Unable to load your rooms.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRooms();
  }, []);

  async function createRoom(e) {
    e.preventDefault();
    setCreating(true);
    setError("");

    try {
      const response = await api.post("/rooms", {
        name: roomName.trim(),
        language: "python",
      });

      setRooms((previous) => [
        response.data,
        ...previous,
      ]);

      setRoomName("");
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : "Unable to create room."
      );
    } finally {
      setCreating(false);
    }
  }

  function openRoom(roomId) {
    navigate(`/workspace?room=${encodeURIComponent(roomId)}`);
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="dashboard-page">

      <header className="dashboard-header">
        <div className="dashboard-logo">
          <Code2 size={30} />
          <span>CodeSync AI</span>
        </div>

        <div className="dashboard-account">
          <div className="dashboard-avatar">
            {user?.username?.[0]?.toUpperCase() || "D"}
          </div>

          <span>{user?.username}</span>

          <button
            className="dashboard-secondary"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard-main">

        <section className="dashboard-welcome">
          <span className="dashboard-eyebrow">
            DEVELOPER WORKSPACE
          </span>

          <h1>Welcome, {user?.username}</h1>

          <p>
            Collaborate, practice coding and build
            your programming skills.
          </p>
        </section>

        <section className="dashboard-stats">

          <div className="dashboard-stat">
            <FolderCode size={24} />
            <span>Total rooms</span>
            <strong>{rooms.length}</strong>
          </div>

          <div className="dashboard-stat">
            <Code2 size={24} />
            <span>Owned rooms</span>
            <strong>
              {rooms.filter(
                (room) => room.owner_id === user?.id
              ).length}
            </strong>
          </div>

          <div className="dashboard-stat">
            <Users size={24} />
            <span>Shared rooms</span>
            <strong>
              {rooms.filter(
                (room) => room.owner_id !== user?.id
              ).length}
            </strong>
          </div>

        </section>

        <section className="dashboard-create">
          <h2>Create a coding room</h2>

          <p>
            Start a new collaborative Python workspace.
          </p>

          <form onSubmit={createRoom}>
            <input
              type="text"
              placeholder="Enter room name"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              minLength={3}
              maxLength={100}
              required
            />

            <button
              className="dashboard-primary"
              disabled={creating || roomName.trim().length < 3}
              type="submit"
            >
              <Plus size={18} />
              {creating ? "Creating..." : "Create Room"}
            </button>
          </form>
        </section>

        {error && (
          <div className="dashboard-error">
            {error}
          </div>
        )}

        <section className="dashboard-rooms">

          <div className="dashboard-section-header">
            <h2>Your workspaces</h2>

            <button
              className="dashboard-secondary"
              onClick={loadRooms}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {loading ? (
            <p>Loading workspaces...</p>
          ) : rooms.length === 0 ? (
            <div className="dashboard-empty">
              <FolderCode size={40} />
              <h3>No rooms yet</h3>
              <p>Create your first coding workspace.</p>
            </div>
          ) : (
            <div className="dashboard-room-grid">

              {rooms.map((room) => (
                <article
                  className="dashboard-room-card"
                  key={room.id}
                >
                  <div className="dashboard-room-top">
                    <Code2 size={25} />

                    <span className="dashboard-role">
                      {room.owner_id === user?.id
                        ? "Owner"
                        : "Member"}
                    </span>
                  </div>

                  <h3>{room.name}</h3>

                  <span className="dashboard-language">
                    Python
                  </span>

                  <div className="dashboard-room-date">
                    <Clock size={14} />
                    {new Date(
                      room.created_at
                    ).toLocaleDateString()}
                  </div>

                  <button
                    className="dashboard-open"
                    onClick={() => openRoom(room.id)}
                  >
                    Open Workspace
                    <ArrowRight size={17} />
                  </button>
                </article>
              ))}

            </div>
          )}

        </section>
      </main>
    </div>
  );
}
