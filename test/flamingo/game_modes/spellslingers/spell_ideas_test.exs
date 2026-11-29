defmodule Flamingo.GameModes.Spellslingers.SpellIdeasTest do
  use Flamingo.DataCase, async: false

  import Flamingo.AccountsFixtures

  alias Flamingo.GameModes.Spellslingers
  alias Flamingo.GameModes.Spellslingers.{Catalog, Spellbook}
  alias Flamingo.GameModes.Spellslingers.SpellIdeas

  setup do
    on_exit(fn -> Catalog.put_community([]) end)
    :ok
  end

  defp spell(name),
    do:
      Spellbook.build(%{
        id: "custom1",
        name: name,
        effect: :recipe,
        color: "#8b5cf6",
        sprite: 3,
        ammo: 2,
        radius: 8,
        damage: 30,
        knock: 30,
        recipe: %{impact: [%{part: :blast}, %{part: :crater, size: 4}]}
      })

  test "an idea joins the community book once enabled, and leaves it when its maker edits it" do
    scope = user_scope_fixture()
    {:ok, idea} = SpellIdeas.submit(scope, spell("Mole Bomb"))
    assert Catalog.community() == []

    {:ok, idea} = SpellIdeas.set_enabled(idea, true)
    [community] = Catalog.community()
    assert community.name == "Mole Bomb by A player"
    assert community.id == SpellIdeas.spell_id(idea)
    assert community.recipe == spell("x").recipe

    {:ok, idea} = SpellIdeas.submit(scope, spell("Mole Bomb II"), idea)
    refute idea.enabled
    assert Catalog.community() == []

    assert SpellIdeas.submit(user_scope_fixture(), spell("Mine"), idea) == {:error, :not_yours}

    {:ok, _} = SpellIdeas.reject(idea)
    assert SpellIdeas.list_all() == []
  end

  test "a player keeps at most ten ideas" do
    scope = user_scope_fixture()

    for n <- 1..SpellIdeas.max_per_player(),
        do: {:ok, _} = SpellIdeas.submit(scope, spell("Idea #{n}"))

    assert SpellIdeas.submit(scope, spell("One more")) == {:error, :too_many}
  end

  test "only a duel started with the community book carries its spells" do
    {:ok, idea} = SpellIdeas.submit(user_scope_fixture(), spell("Mole Bomb"))
    {:ok, idea} = SpellIdeas.set_enabled(idea, true)
    id = SpellIdeas.spell_id(idea)

    roster = %{
      players: %{"a" => %{id: "a", name: "A", connected: true}},
      player_order: ["a"],
      host_id: "a"
    }

    start = fn book ->
      settings = %{seed: 1, bots: 1, arena_map: "isles", spell_book: book}
      context = %{roster: roster, actor_id: "a"}
      {:ok, %{state: state}} = Spellslingers.start(Spellslingers.new(), settings, context)
      Spellslingers.view(state, "a", roster)
    end

    refute id in start.("standard").my_spells

    view = start.("community")
    assert id in view.my_spells
    assert view.ammo[id] == 2
    assert Enum.any?(view.spells, &(&1.id == id))
  end
end
