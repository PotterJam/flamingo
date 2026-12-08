defmodule FlamingoWeb.GameModes.Diorama do
  use FlamingoWeb.GameMode

  alias FlamingoWeb.GameModes.{Chameleon, SettingsFields}

  def id, do: :diorama
  def title, do: "Diorama"
  def description, do: "Paint your flamingo to blend into a tiny island, then spot everyone else"

  def theme,
    do: %{
      selected: "bg-teal-400",
      hover: "hover:bg-teal-400",
      lobby: "bg-teal-100",
      game: "bg-teal-100",
      game_text: "text-teal-300",
      banner: "DIORAMA"
    }

  def min_players, do: 1

  def engine, do: Flamingo.GameModes.Chameleon
  def live_view, do: FlamingoWeb.ChameleonLive
  def path(room_id, token), do: ~p"/game/#{room_id}/chameleon?resume_token=#{token}"

  def settings(assigns) do
    ~H"""
    <SettingsFields.rounds form={@form} />
    <Chameleon.fields form={@form} />
    """
  end

  def parse_settings(params) do
    {:ok,
     params
     |> Chameleon.parse()
     |> Map.merge(%{variant: :diorama, rounds: SettingsFields.parse_rounds(params)})}
  end
end
