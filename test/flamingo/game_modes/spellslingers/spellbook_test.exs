defmodule Flamingo.GameModes.Spellslingers.SpellbookTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Spellslingers.{Catalog, Sandbox, Spellbook}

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
