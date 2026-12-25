defmodule Flamingo.GameModes.Spellslingers.MapIdeasTest do
  use Flamingo.DataCase, async: false

  import Flamingo.AccountsFixtures

  alias Flamingo.GameModes.Spellslingers
  alias Flamingo.GameModes.Spellslingers.{Catalog, Maps}
  alias Flamingo.GameModes.Spellslingers.MapIdeas

  setup do
    on_exit(fn -> Maps.put_ideas([]) end)
    :ok
  end

  defp map(name) do
    rows =
      for y <- 0..159 do
        for x <- 0..299,
            into: "",
            do: if(y >= 140 or (y in 20..22 and x in 30..39), do: "#", else: ".")
      end

    {:ok, map} =
      Maps.from_json(%{
        "id" => "draft",
        "name" => name,
        "look" => %{"backdrop" => "cavern", "texture" => "isles", "palette" => "castles"},
        "water_level" => 150,
        "spawns" => [[50, 10], [250, 10]],
        "crates" => [[100, 5]],
        "rows" => rows
      })

    map
  end

  test "an enabled idea is an arena everyone can pick, credited to its maker" do
    user = user_fixture() |> Ecto.Changeset.change(player_name: "Sam") |> Repo.update!()
    scope = user_scope_fixture(user)
    original = map("Spiral Isle")

    {:ok, idea} = MapIdeas.submit(scope, original)
    assert byte_size(idea.land) < 1000
    id = MapIdeas.arena_id(idea)
    assert MapIdeas.get_by_arena_id(id) == Repo.reload!(idea)
    refute List.keymember?(Catalog.maps(), id, 0)

    {:ok, idea} = MapIdeas.set_enabled(idea, true)
    assert {^id, "Spiral Isle by Sam"} = List.keyfind(Catalog.maps(), id, 0)

    arena = Maps.get(id)
    assert arena.terrain == original.terrain
    assert arena.spawns == [{50, 10}, {250, 10}] and arena.crates == [{100, 5}]

    r = %{
      players: %{"a" => %{id: "a", name: "A", connected: true}},
      player_order: ["a"],
      host_id: "a"
    }

    context = %{roster: r, actor_id: "a"}

    {:ok, %{state: state}} =
      Spellslingers.admit_member(Spellslingers.new(), r.players["a"], context)

    {:ok, %{state: state}} =
      Spellslingers.start(state, %{seed: 1, arena_map: id, bots: 1}, context)

    assert state.map_id == id and state.water_level == 150
    assert state.look == %{backdrop: "cavern", texture: "isles", palette: "castles"}

    {:ok, idea} = MapIdeas.submit(scope, map("Spiral Isle 2"), idea)
    refute idea.enabled
    refute List.keymember?(Catalog.maps(), id, 0)

    assert {:error, :not_yours} = MapIdeas.submit(user_scope_fixture(), map("Mine"), idea)
    {:ok, _} = MapIdeas.reject(idea)
    assert MapIdeas.list_own(scope) == []
  end

  test "a player has at most #{MapIdeas.max_per_player()} ideas" do
    scope = user_scope_fixture()
    map = map("Idea")
    for _ <- 1..MapIdeas.max_per_player(), do: {:ok, _} = MapIdeas.submit(scope, map)
    assert {:error, :too_many} = MapIdeas.submit(scope, map)
  end
end
