defmodule FlamingoWeb.GameModes.Arena do
  use FlamingoWeb.GameMode

  alias Flamingo.GameModes.Arena.{Level, Rules}

  def id, do: :arena
  def title, do: "Arena"
  def description, do: "A top-down shootout where everyone moves at once."

  def guide,
    do:
      "Move around the arena and aim at other players. With fog of war on, opponents can hide beyond your line of sight."

  def art, do: ~p"/images/home/mode-arena.png"

  def theme,
    do: %{
      selected: "bg-red-400",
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
    <div :if={length(Level.options()) > 1} class="mb-4">
      <.input
        field={@form[:map]}
        type="select"
        label="Map"
        options={Level.options()}
        id="arena-level-select"
      />
    </div>
    <div class="mb-4">
      <.input
        field={@form[:bots]}
        type="select"
        label="Bots"
        options={bot_range(@form[:map].value)}
        id="arena-bots-select"
      />
    </div>
    <div class="mb-4">
      <.input
        field={@form[:bullets]}
        type="select"
        label="Starting bullets"
        options={[Rules.pistol().magazine, 3]}
        id="arena-bullets-select"
        disabled={@form[:infinite_ammo].value == "true"}
      />
    </div>
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:infinite_ammo]}
        type="checkbox"
        label="Infinite pistol ammo"
        id="arena-infinite-ammo-input"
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

  def facts(params) do
    {:ok, settings} = parse_settings(params)

    [
      {"Bots", settings.bots},
      {"Starting bullets",
       if(settings.bullets == :infinite, do: "Infinite", else: settings.bullets)},
      {"Fog of war", if(settings.fog, do: "On", else: "Off")},
      {"Bots shoot", if(settings.bots_fire, do: "On", else: "Off")}
    ]
  end

  def parse_settings(params) do
    bullets =
      cond do
        params["infinite_ammo"] == "true" -> :infinite
        params["bullets"] == "3" -> 3
        true -> Rules.pistol().magazine
      end

    bots =
      case Integer.parse(to_string(params["bots"])) do
        {n, ""} -> if n in bot_range(params["map"]), do: n, else: 0
        _ -> 0
      end

    {:ok,
     %{
       map: params["map"],
       bots: bots,
       bullets: bullets,
       fog: params["fog"] != "false",
       bots_fire: params["bots_fire"] == "true"
     }}
  end
end
