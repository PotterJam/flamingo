defmodule FlamingoWeb.GameModes.Arena do
  use FlamingoWeb.GameMode

  alias Flamingo.GameModes.Arena.{Level, Rules}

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

  def preload(assigns) do
    assigns = assign(assigns, :level, Level.select(assigns.map))

    ~H"""
    <div
      hidden
      id={"arena-preload-#{@level}"}
      phx-hook="ArenaPreload"
      phx-update="ignore"
      data-world={Jason.encode!(Rules.world(@level))}
    />
    """
  end

  def settings(assigns) do
    ~H"""
    <div class="mb-4 space-y-1">
      <.input
        :if={length(Level.options()) > 1}
        field={@form[:map]}
        type="select"
        label="Map"
        options={Level.options()}
        id="arena-level-select"
      />
      <.input
        field={@form[:bots]}
        type="select"
        label="Bots"
        options={bot_range(@form[:map].value)}
        id="arena-bots-select"
      />
      <.input
        field={@form[:fog]}
        value={@form[:fog].value || "true"}
        type="checkbox"
        label="Fog of war"
        id="arena-fog-input"
      />
      <.input
        field={@form[:bots_fire]}
        type="checkbox"
        label="Bots shoot"
        id="arena-bots-fire-input"
      />
    </div>
    """
  end

  defp bot_range(map), do: 0..(Level.layout(Level.select(map)).capacity - 1)

  def parse_settings(params) do
    bots =
      case Integer.parse(to_string(params["bots"])) do
        {n, ""} -> if n in bot_range(params["map"]), do: n, else: 0
        _ -> 0
      end

    {:ok,
     %{
       map: params["map"],
       bots: bots,
       fog: params["fog"] != "false",
       bots_fire: params["bots_fire"] == "true"
     }}
  end
end
