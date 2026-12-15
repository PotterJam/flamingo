defmodule FlamingoWeb.HorseChannel do
  use FlamingoWeb, :channel

  alias Flamingo.GameModes.Horse.Rules
  alias Flamingo.Rooms

  def join("horse:" <> room_id, %{"token" => token}, socket) do
    case Rooms.open_channel(room_id, token) do
      {:ok, %{game_mode: :horse, viewer_id: id, final: final, level: level}} ->
        {:ok, Map.merge(Rules.world(level), %{you: id, final: final}),
         assign(socket, :room_id, room_id)}

      _ ->
        {:error, %{reason: :not_found}}
    end
  end

  def handle_in(
        "input",
        %{"seq" => seq, "x" => x, "jump" => jump, "jump_pressed" => pressed},
        socket
      )
      when is_integer(seq) and x in -1..1 and is_boolean(jump) and is_boolean(pressed) do
    Rooms.input(socket.assigns.room_id, %{seq: seq, x: x, jump: jump, jump_pressed: pressed})
    {:noreply, socket}
  end

  def handle_in("pick", %{"round" => round, "slot" => slot}, socket) when is_integer(slot) do
    Rooms.input(socket.assigns.room_id, {:pick, round, slot})
    {:noreply, socket}
  end

  def handle_in("place", %{"round" => round, "x" => x, "y" => y, "vertical" => vertical}, socket)
      when is_integer(x) and is_integer(y) and is_boolean(vertical) do
    Rooms.input(socket.assigns.room_id, {:place, round, x, y, vertical})
    {:noreply, socket}
  end

  def handle_in(_, _, socket), do: {:noreply, socket}

  def handle_info({:frame, frame}, socket) do
    push(socket, "frame", frame)
    {:noreply, socket}
  end
end
