defmodule FlamingoWeb.ArenaController do
  use FlamingoWeb, :controller

  alias Flamingo.{Avatar, Rooms}
  alias FlamingoWeb.GameModes.Arena

  def play(conn, params) do
    head = Map.get(Map.new(Avatar.animals()), params["animal"], 0)

    {:ok, room_id} = Rooms.create_room()
    {:ok, token, _} = Rooms.join(room_id, "Tester", %{Avatar.default() | "head" => head})
    {:ok, _} = Rooms.connect(room_id, token)
    practice = params["practice"] == "shotgun"
    params = if practice, do: Map.put(params, "map", "twilight_tower"), else: params
    {:ok, settings} = Arena.parse_settings(Map.put_new(params, "bots", "1"))

    :ok =
      Rooms.start_game(room_id, Arena.id(), Arena.engine(), %{
        map: settings.map,
        practice: practice,
        bots: settings.bots,
        fog: params["fog"] != "off",
        bots_fire: params["fire"] == "on"
      })

    :ok = Rooms.prepare_handoff(room_id)

    path = Arena.path(room_id, token)
    path = if params["tower"] == "3d", do: path <> "&tower=3d", else: path

    conn
    |> put_session(:arena_playtest, room_id)
    |> redirect(to: path)
  end
end
