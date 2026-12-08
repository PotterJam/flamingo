defmodule FlamingoWeb.GameModes.HideAndSeek do
  use FlamingoWeb.GameMode

  alias FlamingoWeb.GameModes.Chameleon

  def id, do: :hide_and_seek
  def title, do: "Hide & Seek"
  def description, do: "Paint yourself into the island while one flamingo hunts you down"

  def theme,
    do: %{
      selected: "bg-lime-400",
      hover: "hover:bg-lime-400",
      lobby: "bg-lime-100",
      game: "bg-lime-100",
      game_text: "text-lime-300",
      banner: "HIDE & SEEK"
    }

  def min_players, do: 1

  def engine, do: Flamingo.GameModes.Chameleon
  def live_view, do: FlamingoWeb.ChameleonLive
  def path(room_id, token), do: ~p"/game/#{room_id}/chameleon?resume_token=#{token}"

  def settings(assigns) do
    ~H"""
    <Chameleon.fields form={@form} />
    """
  end

  def parse_settings(params),
    do: {:ok, params |> Chameleon.parse() |> Map.put(:variant, :stalk)}
end
