defmodule FlamingoWeb.GameModes.Arena do
  use FlamingoWeb.GameMode

  def id, do: :arena
  def title, do: "Arena"
  def description, do: "Top-down realtime shootout"

  def theme,
    do: %{
      selected: "bg-red-400",
      hover: "hover:bg-red-400",
      lobby: "bg-red-100",
      game: "bg-red-100",
      game_text: "text-red-300",
      banner: "ARENA"
    }

  def min_players, do: 1

  def engine, do: Flamingo.GameModes.Arena
  def live_view, do: FlamingoWeb.ArenaLive
  def path(room_id, token), do: ~p"/game/#{room_id}/arena?resume_token=#{token}"

  def settings(assigns), do: ~H""

  def parse_settings(_params), do: {:ok, %{}}
end
