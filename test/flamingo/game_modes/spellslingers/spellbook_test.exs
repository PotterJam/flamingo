defmodule Flamingo.GameModes.Spellslingers.SpellbookTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Spellslingers.{Catalog, Recipe, Sandbox, Spellbook, Terrain}
  alias FlamingoWeb.GameModes.Spellslingers.Workshop.SpellDraft

  @tag :tmp_dir
  test "writing the spellbook and reading it back gives the same spells", %{tmp_dir: dir} do
    path = Path.join(dir, "spellbook.exs")
    Spellbook.write(Catalog.spells(), path)

    read = Enum.map(Spellbook.read(path), &Spellbook.build/1)
    assert read == Catalog.spells()
    assert Spellbook.encode(read) == File.read!(path)
    refute Map.has_key?(hd(Spellbook.read(path)), :wind)
  end

  test "the arsenal's ammo and unlocks come from the spellbook" do
    assert Catalog.starting_ammo()["thunderegg"] == 1
    refute Map.has_key?(Catalog.starting_ammo(), "firebolt")
    assert Catalog.unlock("starfall") == 6
  end

  test "every spell, recipe part and workshop combination casts in the sandbox" do
    state = Sandbox.new("isles", 7)
    [dummy | _] = for {"bot-" <> _, u} <- state.units, do: u
    blank = SpellDraft.blank([])
    casts = for {_, cast} <- SpellDraft.casts(blank), do: cast

    built =
      for {_, effect} <- SpellDraft.effects(), cast <- casts do
        {"#{effect} #{cast}",
         SpellDraft.apply(blank, %{"effect" => "#{effect}", "cast" => cast}, [], [])}
      end

    parts =
      for part <- Recipe.part_ids(), cast <- casts do
        spell = SpellDraft.apply(blank, %{"cast" => cast}, [], [])
        {"#{part} part #{cast}", %{spell | recipe: %{impact: [%{part: part}]}}}
      end

    book = for spell <- Catalog.spells(), do: {spell.id, spell}

    failures =
      for {label, spell} <- book ++ built ++ parts,
          error = cast_error(state, spell, dummy),
          do: {label, error}

    assert [] == failures
  end

  defp cast_error(state, spell, dummy) do
    target = if spell.place, do: {dummy.x * 1.0, dummy.y - 2.0}
    Sandbox.cast(state, spell, 60, 70, target)
    nil
  rescue
    error -> Exception.message(error)
  end

  describe "recipe spells" do
    setup do
      state = Sandbox.new("isles", 7)
      you = state.units[Sandbox.you()]
      [dummy | _] = for {"bot-" <> _, u} <- state.units, do: u
      %{state: state, you: you, dummy: dummy}
    end

    defp recipe(fields, impact),
      do:
        Spellbook.build(
          Map.merge(
            %{id: "test", name: "Test", effect: :recipe, color: "#000", sprite: 0},
            Map.put(fields, :recipe, %{impact: impact})
          )
        )

    defp solid_cells(state), do: for(<<c <- state.terrain>>, reduce: 0, do: (n -> n + c))

    test "a placed dig removes land and hurts nobody", %{state: state, dummy: dummy} do
      spell = recipe(%{place: true, sky: true}, [%{part: :crater, size: 8}])
      after_cast = Sandbox.cast(state, spell, 0, 0, {dummy.x * 1.0, dummy.y * 1.0})

      assert solid_cells(after_cast) < solid_cells(state)
      assert after_cast.units[dummy.id].hp == dummy.hp
    end

    test "digging opens the land step by step as the spell gets there", %{state: state} do
      drill =
        Spellbook.build(%{
          id: "test",
          name: "Test",
          effect: :recipe,
          color: "#000",
          sprite: 0,
          recipe: %{drill: 20, impact: [%{part: :tunnel, length: 20}]}
        })

      for spell <- [Catalog.spell("tunnel"), drill] do
        after_cast = Sandbox.cast(state, spell, -30, 70)
        digs = Enum.filter(after_cast.timeline.events, &(&1.kind == "dig"))
        circles = for dig <- digs, [x, y, r] <- dig.circles, do: {x, y, r}

        assert Terrain.carve(state, circles).terrain == after_cast.terrain
        assert length(Enum.uniq_by(digs, & &1.at)) > 5
      end
    end

    test "a placed build adds land", %{state: state, you: you} do
      spell = recipe(%{place: true}, [%{part: :build, shape: :mound, size: 5}])
      after_cast = Sandbox.cast(state, spell, 0, 0, {you.x + 12.0, you.y - 10.0})

      assert solid_cells(after_cast) > solid_cells(state)
    end

    test "a blast part takes its numbers from the spell", %{state: state, dummy: dummy} do
      spell =
        recipe(%{place: true, radius: 6, damage: 40, knock: 0}, [%{part: :blast}])

      after_cast = Sandbox.cast(state, spell, 0, 0, {dummy.x + 0.5, dummy.y * 1.0})

      assert after_cast.units[dummy.id].hp < dummy.hp
      assert Enum.any?(after_cast.timeline.segments, &(&1.radius == 6))
    end
  end
end
