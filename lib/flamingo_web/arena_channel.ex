defmodule FlamingoWeb.ArenaChannel do
  use FlamingoWeb, :channel

  alias Flamingo.GameModes.Arena
  alias Flamingo.Rooms

  def join("arena:" <> room_id, %{"token" => token}, socket) do
    case Rooms.open_channel(room_id, token) do
      {:ok, id} -> {:ok, Map.put(Arena.world(), :you, id), assign(socket, :room_id, room_id)}
      {:error, reason} -> {:error, %{reason: reason}}
    end
  end

  def handle_in("input", %{"x" => x, "y" => y, "aim" => aim}, socket)
      when x in -1..1 and y in -1..1 and is_number(aim) do
    Rooms.input(socket.assigns.room_id, %{move: {x, y}, aim: aim})
    {:noreply, socket}
  end

  def handle_info({:frame, frame}, socket) do
    push(socket, "frame", frame)
    {:noreply, socket}
  end
end
