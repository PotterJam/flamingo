defmodule Flamingo.GameModes.Spellslingers.Sandbox do
  alias Flamingo.GameModes.Spellslingers
  alias Flamingo.GameModes.Spellslingers.{Catalog, Spells}

  @you "dev"
  @walk 500

  def you, do: @you

  def roster do
    %{
      player_order: [@you],
      players: %{@you => %{name: "You", connected: true, avatar: nil}},
      host_id: @you
    }
  end

  def new(map \\ "random", seed \\ :rand.uniform(1_000_000_000)) do
    settings = %{bots: 2, arena_map: map, turn_length: 40, seed: seed}
    context = %{roster: roster(), actor_id: @you, now: DateTime.utc_now()}
    {:ok, %{state: state}} = Spellslingers.start(Spellslingers.new(), settings, context)

    players =
      Map.new(state.players, fn
        {"bot-" <> n = id, p} -> {id, %{p | name: "Dummy #{n}"}}
        other -> other
      end)

    ready(%{state | players: players, current_id: @you})
  end

  def cast(state, spell, angle, power, target \\ nil) do
    state
    |> Spells.run(
      @you,
      spell.id,
      target,
      &Spells.effect(spell.effect, &1, @you, spell, angle, power),
      spell.grand
    )
    |> ready()
  end

  def move(state, command) do
    context = %{roster: roster(), actor_id: @you, now: nil}

    case Spellslingers.command(state, @you, command, context) do
      {:ok, %{state: moved}} -> {:ok, ready(moved)}
      {:error, reason} -> {:error, reason}
      _ -> {:error, :ignored}
    end
  end

  def detonate(state), do: state |> Spells.detonate_runes(@you) |> ready()

  def client_state(state, spells, selected, full?) do
    view = Spellslingers.view(state, @you, roster())

    view
    |> Map.take([
      :phase,
      :viewer_id,
      :current_id,
      :player_order,
      :wind,
      :width,
      :height,
      :water_level,
      :units,
      :timeline,
      :participation,
      :crates,
      :map_id,
      :look,
      :quick_used,
      :runes,
      :retreat,
      :bot_aim,
      :walk_left,
      :terrain,
      :physics
    ])
    |> Map.merge(%{
      spells: spells ++ [Catalog.surge()],
      my_spells: Enum.map(spells, & &1.id),
      selected_spell: selected,
      full: full?,
      players: Map.new(view.players, fn {id, p} -> {id, %{name: p.name, color: p.color}} end)
    })
  end

  defp ready(state),
    do: %{
      state
      | phase: :arena_aim,
        current_id: @you,
        retreat: false,
        quick_used: false,
        busy_until: nil,
        walk_left: max(state.walk_left, @walk)
    }
end
