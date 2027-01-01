defmodule FlamingoWeb.ArenaController do
  use FlamingoWeb, :controller

  alias Flamingo.{Avatar, Rooms}
  alias FlamingoWeb.GameModes.Arena

  def play(conn, params) do
    head = Map.get(Map.new(Avatar.animals()), params["animal"], 0)

    {:ok, room_id} = Rooms.create_room()
    {:ok, token, _} = Rooms.join(room_id, "Tester", %{Avatar.default() | "head" => head})
    {:ok, _} = Rooms.connect(room_id, token)
    practice = %{"shotgun" => :shotgun, "bat" => :bat, "fists" => :fists}[params["practice"]]
    params = if practice, do: Map.put(params, "map", "twilight_tower"), else: params
    params = if practice == :fists, do: Map.put(params, "bots", "1"), else: params
    {:ok, settings} = Arena.parse_settings(Map.put_new(params, "bots", "1"))

    :ok =
      Rooms.start_game(room_id, Arena.id(), Arena.engine(), %{
        map: settings.map,
        practice: practice,
        bots: settings.bots,
        bullets: settings.bullets,
        magazines: settings.magazines,
        fog: params["fog"] != "off",
        bots_fire: params["fire"] == "on"
      })

    :ok = Rooms.prepare_handoff(room_id)

    conn
    |> put_session(:arena_playtest, room_id)
    |> redirect(to: Arena.path(room_id, token))
  end
end
