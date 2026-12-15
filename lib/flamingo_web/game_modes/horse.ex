defmodule FlamingoWeb.GameModes.Horse do
  use FlamingoWeb.GameMode

  def id, do: :horse
  def title, do: "Ultimate Flamingo Horse"
  def description, do: "Build a factory course together. Reach the flag while someone else falls."

  def theme,
    do: %{
      selected: "bg-orange-400",
      hover: "hover:bg-orange-400",
      lobby: "bg-orange-100",
      game: "bg-orange-100",
      game_text: "text-orange-300",
      banner: "HORSE"
    }

  def min_players, do: 1

  def engine, do: Flamingo.GameModes.Horse
  def live_view, do: FlamingoWeb.HorseLive
  def path(room_id, token), do: ~p"/game/#{room_id}/horse?resume_token=#{token}"

  def settings(assigns), do: ~H""

  def parse_settings(_params), do: {:ok, %{}}
end
