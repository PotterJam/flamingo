defmodule Flamingo.GameModes.Spellslingers.Catalog do
  @moduledoc """
  The arsenal: every trick a flamingo has up its wing, as in Worms. Everyone has the
  same kit, each with its ammo and the number of its thrower's turns before it unlocks.
  """

  alias Flamingo.GameModes.Spellslingers.Spellbook

  @external_resource Spellbook.path()
  @spells Enum.map(Spellbook.read(), &Spellbook.build/1)

  @spell_index Map.new(@spells, &{&1.id, &1})

  @surge Spellbook.build(%{
           id: "surge",
           name: "Coconut storm",
           color: "#f43f5e",
           sprite: 7,
           school: :fire,
           meteor: true,
           size: 26,
           spin: true,
           radius: 5,
           damage: 16,
           knock: 22
         })

  # {spell, starting ammo, turns of its caster's before it unlocks}. Spell crates add ammo.
  @arsenal Enum.map(@spells, &{&1.id, &1.ammo, &1.unlock})

  @arsenal_ids Enum.map(@arsenal, &elem(&1, 0))
  @starting_ammo for {id, ammo, _} <- @arsenal, ammo != :infinite, into: %{}, do: {id, ammo}
  @unlocks for {id, _, turns} <- @arsenal, turns > 0, into: %{}, do: {id, turns}

  @maps [
    {"isles", "Floating Isles"},
    {"flamingo", "Flamingo Isle"},
    {"castles", "Twin Keeps"},
    {"cavern", "Crystal Cavern"},
    {"archipelago", "Archipelago"}
  ]

  def spells, do: @spells
  def built_in_maps, do: @maps
  def maps, do: @maps ++ Enum.map(Flamingo.GameModes.Spellslingers.Maps.all(), &{&1.id, &1.name})
  def map_ids, do: Enum.map(maps(), &elem(&1, 0))
  def arsenal_ids, do: @arsenal_ids
  def starting_ammo, do: @starting_ammo
  def surge, do: @surge

  @community {__MODULE__, :community}

  def community, do: :persistent_term.get(@community, [])

  def put_community(spells) do
    if spells != community(), do: :persistent_term.put(@community, spells)
    :ok
  end

  @doc "How many of its caster's turns must pass before a spell can be cast."
  def unlock(id), do: Map.get(@unlocks, id, 0)
  def grand?(id), do: match?(%{grand: true}, Map.get(@spell_index, id))
  def spell(id), do: Map.fetch!(@spell_index, id)

  def fetch_spell(id) do
    case Map.fetch(@spell_index, id) do
      {:ok, spell} -> {:ok, spell}
      :error -> {:error, :unknown_spell}
    end
  end
end
