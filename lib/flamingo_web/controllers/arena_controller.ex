defmodule FlamingoWeb.ArenaController do
  use FlamingoWeb, :controller

  alias Flamingo.Rooms
  alias FlamingoWeb.GameModes.Arena

  def play(conn, params) do
    {:ok, room_id} = Rooms.create_room()
    {:ok, token, _} = Rooms.join(room_id, "Tester")
    {:ok, _} = Rooms.connect(room_id, token)

    :ok =
      Rooms.start_game(room_id, Arena.id(), Arena.engine(), %{
        map: params["map"],
        bots: if(params["bots"] == "0", do: 0, else: 1),
        fog: params["fog"] != "off",
        bots_fire: params["fire"] == "on"
      })

    :ok = Rooms.prepare_handoff(room_id)
    redirect(conn, to: Arena.path(room_id, token))
  end
end
