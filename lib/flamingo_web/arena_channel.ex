defmodule FlamingoWeb.ArenaChannel do
  use FlamingoWeb, :channel

  alias Flamingo.GameModes.Arena.Rules
  alias Flamingo.Rooms

  def join("arena:" <> room_id, %{"token" => token}, socket) do
    case Rooms.open_channel(room_id, token) do
      {:ok, %{game_mode: :arena, viewer_id: id, map: map} = view} ->
        world = Map.merge(Rules.world(map), Map.take(view, [:practice, :magazines]))
        {:ok, Map.put(world, :you, id), assign(socket, :room_id, room_id)}

      _ ->
        {:error, %{reason: :not_found}}
    end
  end

  def handle_in("ready", _, socket) do
    Rooms.input(socket.assigns.room_id, :ready)
    {:noreply, socket}
  end

  def handle_in(
        "input",
        %{
          "seq" => seq,
          "x" => x,
          "y" => y,
          "aim" => aim,
          "fire" => fire,
          "throw" => throw,
          "toss" => toss,
          "dash" => dash,
          "reload" => reload,
          "weapon" => weapon,
          "view_tick" => view
        },
        socket
      )
      when seq in 0..0xFFFFFFFF and x in -1..1 and y in -1..1 and is_number(aim) and
             abs(aim) <= 7 and is_boolean(fire) and is_boolean(throw) and is_boolean(toss) and
             is_boolean(dash) and
             is_boolean(reload) and weapon in ["pistol", "shotgun", "bat", "fists"] and
             is_number(view) do
    Rooms.input(socket.assigns.room_id, %{
      seq: seq,
      move: {x, y},
      aim: aim,
      fire: fire,
      throw: throw,
      toss: toss,
      dash: dash,
      reload: reload,
      weapon: String.to_existing_atom(weapon),
      view_tick: view
    })

    {:noreply, socket}
  end

  def handle_info({:frame, frame}, socket) do
    push(socket, "frame", frame)
    {:noreply, socket}
  end
end
