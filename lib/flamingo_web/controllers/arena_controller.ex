defmodule FlamingoWeb.ArenaController do
  use FlamingoWeb, :controller

  alias Flamingo.{Avatar, Rooms}
  alias FlamingoWeb.ArenaGrenadeJig
  alias FlamingoWeb.GameModes.Arena

  def play(conn, params) do
    head = Map.get(Map.new(Avatar.animals()), params["animal"], 0)

    {:ok, room_id} = Rooms.create_room()
    {:ok, token, _} = Rooms.join(room_id, "Tester", %{Avatar.default() | "head" => head})
    {:ok, _} = Rooms.connect(room_id, token)
    {practice, params} = practice(params)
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

    conn
    |> put_session(:arena_playtest, room_id)
    |> redirect(to: Arena.path(room_id, token))
  end

  defp practice(%{"practice" => "shotgun"} = params),
    do: {:shotgun, Map.put(params, "map", "twilight_tower")}

  defp practice(%{"practice" => "grenade"} = params) do
    params = Map.merge(%{"bots" => "3", "fog" => "off"}, params)

    {{:grenade, %{using: :tuned, tuned: ArenaGrenadeJig.start()}},
     Map.put(params, "map", "twilight_tower")}
  end

  defp practice(params), do: {nil, params}
end
