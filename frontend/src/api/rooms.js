import api from "./client";

export async function getRoom(roomId) {
  const response = await api.get(`/rooms/${roomId}`);
  return response.data;
}

export async function getRoomMembers(roomId) {
  const response = await api.get(
    `/rooms/${roomId}/members`
  );
  return response.data;
}

export async function inviteMember(roomId, username, role) {
  const response = await api.post(
    `/rooms/${roomId}/invite`,
    {
      username,
      role,
    }
  );

  return response.data;
}

export async function deleteRoom(roomId) {
  const response = await api.delete(`/rooms/${roomId}`);
  return response.data;
}

export async function getWebSocketTicket(roomId) {
  const response = await api.post(
    `/rooms/${roomId}/ws-ticket`
  );

  return response.data;
}