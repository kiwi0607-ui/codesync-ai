import { useEffect, useState } from "react";

import {
  Users,
  UserPlus,
  X,
  Copy,
  Trash2,
  Shield,
  RefreshCw,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import {
  getRoom,
  getRoomMembers,
  inviteMember,
  deleteRoom,
} from "../api/rooms";

import "./RoomManager.css";

export default function RoomManager({ roomId, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("editor");

  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isOwner = room?.owner_id === user?.id;

  function getError(err, fallback) {
    const detail = err.response?.data?.detail;
    return typeof detail === "string" ? detail : fallback;
  }

  async function loadRoom() {
    setLoading(true);
    setError("");

    try {
      const [roomData, memberData] = await Promise.all([
        getRoom(roomId),
        getRoomMembers(roomId),
      ]);

      setRoom(roomData);
      setMembers(memberData);
    } catch (err) {
      setRoom(null);
      setMembers([]);
      setError(getError(err, "Unable to load room details."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoom();
  }, [roomId]);

  async function handleInvite(e) {
    e.preventDefault();

    setInviting(true);
    setError("");
    setSuccess("");

    try {
      await inviteMember(
        roomId,
        username.trim(),
        role
      );

      setSuccess(`${username.trim()} added successfully.`);
      setUsername("");

      await loadRoom();
    } catch (err) {
      setError(getError(err, "Unable to invite member."));
    } finally {
      setInviting(false);
    }
  }

  async function handleCopyLink() {
    const link =
      `${window.location.origin}/workspace?room=` +
      encodeURIComponent(roomId);

    setError("");
    setSuccess("");

    try {
      await navigator.clipboard.writeText(link);
      setSuccess("Room link copied successfully.");
    } catch {
      setError("Unable to copy the room link.");
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      "Delete this room? This action cannot be undone."
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");

    try {
      await deleteRoom(roomId);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getError(err, "Unable to delete room."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="room-manager-overlay">
      <div
        className="room-manager"
        role="dialog"
        aria-modal="true"
        aria-label="Room management"
      >

        <div className="rm-header">
          <div className="rm-heading">
            <Users size={24} />
            <h2>Room Management</h2>
          </div>

          <button
            className="rm-icon-button"
            onClick={onClose}
            aria-label="Close room management"
          >
            <X size={22} />
          </button>
        </div>

        {error && (
          <div className="rm-error">{error}</div>
        )}

        {success && (
          <div className="rm-success">{success}</div>
        )}

        {loading ? (
          <p>Loading room details...</p>
        ) : room ? (
          <>

            <div className="rm-room-info">
              <h3>{room.name}</h3>

              <span className="rm-role">
                {isOwner ? "Owner" : "Member"}
              </span>

              <p>Language: {room.language}</p>
            </div>

            <button
              className="rm-secondary"
              onClick={handleCopyLink}
            >
              <Copy size={17} />
              Copy Room Link
            </button>

            <div className="rm-section-header">
              <h3>Room Members ({members.length})</h3>

              <button
                className="rm-icon-button"
                onClick={loadRoom}
                aria-label="Refresh members"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <div className="rm-members">
              {members.map((member) => (
                <div
                  className="rm-member"
                  key={member.user_id}
                >
                  <div className="rm-avatar">
                    {member.username[0].toUpperCase()}
                  </div>

                  <div className="rm-member-info">
                    <strong>{member.username}</strong>
                    <span>
                      {member.user_id === user?.id
                        ? "You"
                        : "Collaborator"}
                    </span>
                  </div>

                  <span
                    className={`rm-role ${member.role}`}
                  >
                    {member.role}
                  </span>
                </div>
              ))}
            </div>

            {isOwner && (
              <>
                <div className="rm-invite-section">
                  <h3>
                    <UserPlus size={19} />
                    Invite Member
                  </h3>

                  <form onSubmit={handleInvite}>
                    <label>Username</label>

                    <input
                      type="text"
                      placeholder="Enter username"
                      value={username}
                      onChange={(e) =>
                        setUsername(e.target.value)
                      }
                      minLength={3}
                      maxLength={50}
                      required
                    />

                    <label>Permission</label>

                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value)
                      }
                    >
                      <option value="editor">
                        Editor
                      </option>

                      <option value="viewer">
                        Viewer
                      </option>
                    </select>

                    <p className="rm-permission-note">
                      <Shield size={15} />
                      Viewer restrictions will be enforced
                      when WebSocket authorization is enabled.
                    </p>

                    <button
                      className="rm-primary"
                      type="submit"
                      disabled={
                        inviting || username.trim().length < 3
                      }
                    >
                      <UserPlus size={17} />

                      {inviting
                        ? "Adding member..."
                        : "Invite Member"}
                    </button>
                  </form>
                </div>

                <div className="rm-danger-zone">
                  <h3>Danger Zone</h3>

                  <button
                    className="rm-delete"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    <Trash2 size={17} />

                    {deleting
                      ? "Deleting..."
                      : "Delete Room"}
                  </button>
                </div>
              </>
            )}

          </>
        ) : (
          <button
            className="rm-secondary"
            onClick={loadRoom}
          >
            <RefreshCw size={17} />
            Retry
          </button>
        )}

      </div>
    </div>
  );
}