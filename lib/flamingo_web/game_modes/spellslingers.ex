defmodule FlamingoWeb.GameModes.Spellslingers do
  use FlamingoWeb.GameMode

  alias Flamingo.GameModes.Spellslingers, as: Engine
  alias Flamingo.GameModes.Spellslingers.Maps
  alias FlamingoWeb.GameModes.SettingsFields

  def id, do: :spellslingers
  def title, do: "Spells"

  def description,
    do: "Flamingos take turns hurling spells across a crumbling island"

  def theme,
    do: %{
      selected: "bg-amber-400",
      hover: "hover:bg-amber-400",
      lobby: "bg-amber-100",
      game: "bg-amber-100",
      game_text: "text-amber-300",
      banner: "SPELLSLINGERS"
    }

  # AI wizards can fill the arena, so one person can play alone.
  def min_players, do: 1

  def engine, do: Engine
  def live_view, do: FlamingoWeb.SpellslingersLive
  def path(room_id, token), do: ~p"/game/#{room_id}/spellslingers?resume_token=#{token}"

  @bot_range 1..Engine.max_bots()

  def settings(assigns) do
    ~H"""
    <SettingsFields.turn_length form={@form} label="Turn length(s)" />
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:arena_map]}
        type="select"
        label="Arena"
        options={arena_options()}
        id="arena-map-select"
      />
      <.link
        href={~p"/maps"}
        target="_blank"
        id="arena-make-map"
        class="text-xs font-bold underline hover:text-amber-700"
      >
        Make your own arena
      </.link>
    </div>
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:spell_book]}
        type="select"
        label="Spells"
        options={[{"Standard", "standard"}, {"Standard + community", "community"}]}
        id="arena-spell-book-select"
      />
      <.link
        href={~p"/spells"}
        target="_blank"
        id="arena-make-spell"
        class="text-xs font-bold underline hover:text-amber-700"
      >
        Make your own spell
      </.link>
    </div>
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:bots]}
        type="select"
        label="AI flamingos"
        options={bot_options()}
        id="arena-bots-select"
      />
    </div>
    """
  end

  # The flamingos, and the arena's backdrop and ground once the host has picked one.
  def prefetch(params) do
    arena =
      if params["arena_map"] in Enum.map(Engine.maps(), &elem(&1, 0)), do: params["arena_map"]

    look = arena && (Maps.get(arena) || %{look: %{backdrop: arena, texture: arena}}).look
    images = ["wizard" | if(look, do: ["bg_#{look.backdrop}", "tex_#{look.texture}"], else: [])]
    Enum.map(images, &~p"/images/spellslingers/#{&1 <> ".webp"}")
  end

  defp arena_options,
    do: [{"Random arena", "random"} | Enum.map(Engine.maps(), fn {id, name} -> {name, id} end)]

  defp bot_options, do: [{"None", "0"} | Enum.map(@bot_range, &{"#{&1}", "#{&1}"})]

  def parse_settings(params) do
    arena_ids = Enum.map(Engine.maps(), fn {id, _name} -> id end)
    arena = if params["arena_map"] in arena_ids, do: params["arena_map"], else: "random"

    bots =
      case Integer.parse(to_string(params["bots"])) do
        {n, ""} when n in @bot_range -> n
        _ -> 0
      end

    book = if params["spell_book"] == "community", do: "community", else: "standard"

    {:ok,
     %{
       turn_length: SettingsFields.parse_turn_length(params),
       arena_map: arena,
       bots: bots,
       spell_book: book
     }}
  end
end
