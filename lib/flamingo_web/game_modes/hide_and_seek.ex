defmodule FlamingoWeb.GameModes.HideAndSeek do
  use FlamingoWeb.GameMode

  alias Flamingo.GameModes.Chameleon, as: Engine

  def id, do: :hide_and_seek
  def title, do: "Hide & Seek"
  def description, do: "Paint yourself into the hotel while one flamingo hunts you down"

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

  def engine, do: Engine
  def live_view, do: FlamingoWeb.ChameleonLive
  def path(room_id, token), do: ~p"/game/#{room_id}/chameleon?resume_token=#{token}"

  def settings(assigns) do
    ~H"""
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:pace]}
        type="select"
        label="Pace"
        options={[
          {"Quick (45s hide, 60s seek)", "quick"},
          {"Standard (75s hide, 90s seek)", "standard"},
          {"Relaxed (90s hide, 120s seek)", "relaxed"}
        ]}
        value={parse(@form.params).pace}
        id="chameleon-pace-select"
      />
    </div>
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:ai_flamingos]}
        type="select"
        label="AI flamingos"
        options={[{"None", "0"} | Enum.map(1..Engine.max_bots(), &{"#{&1}", "#{&1}"})]}
        value={parse(@form.params).bots}
        id="chameleon-bots-select"
      />
    </div>
    """
  end

  def parse_settings(params), do: {:ok, parse(params)}

  defp parse(params) do
    pace = if params["pace"] in Engine.paces(), do: params["pace"], else: "standard"

    bots =
      case Integer.parse(to_string(params["ai_flamingos"] || "2")) do
        {n, ""} when n in 0..5 -> n
        _ -> 2
      end

    %{pace: pace, bots: bots}
  end
end
