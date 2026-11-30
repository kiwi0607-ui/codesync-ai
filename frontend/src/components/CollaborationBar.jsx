
import { useState } from "react";
import { Users, LogIn, Copy } from "lucide-react";

export default function CollaborationBar({
  roomId,
  username,
  status,
  users,
  onJoin,
}) {
  const [roomInput, setRoomInput] = useState(roomId);
  const [nameInput, setNameInput] = useState(username);
  const [copyMessage, setCopyMessage] = useState("");

  async function copyRoomLink() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("room", roomId);

      await navigator.clipboard.writeText(url.toString());

      setCopyMessage("Copied!");
    } catch {
      setCopyMessage("Copy failed");
    }
  }

  return (
    <div className="collaboration-bar">
      <form
        className="room-controls"
        onSubmit={(event) => {
          event.preventDefault();

          const room = roomInput.trim();
          const name = nameInput.trim();

          if (room && name) {
            onJoin(room, name);
            setCopyMessage("");
          }
        }}
      >
        <Users size={18} color="#818cf8" />

        <input
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder="Your name"
          maxLength={30}
          required
        />

        <input
          value={roomInput}
          onChange={(e) => setRoomInput(e.target.value)}
          placeholder="Room ID"
          maxLength={64}
          pattern="[A-Za-z0-9_-]+"
          required
        />

        <button className="join-button" type="submit">
          <LogIn size={15} />
          Join Room
        </button>
      </form>

      <div className="room-presence">
        <span
          className={`connection-dot ${
            status === "connected" ? "online" : "offline"
          }`}
        />

        <span>{status}</span>

        <div className="avatars">
          {users.map((user) => (
            <div
              className="avatar"
              key={user.id}
              title={user.name}
              style={{ backgroundColor: user.color }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
          ))}
        </div>

        <span>{users.length} online</span>

        <button
          className="icon-button"
          onClick={copyRoomLink}
          title="Copy room link"
        >
          <Copy size={16} />
          {copyMessage}
        </button>
      </div>
    </div>
  );
}
