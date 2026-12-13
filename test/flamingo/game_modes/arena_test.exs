defmodule Flamingo.GameModes.ArenaTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Arena
  alias Arena.{Bots, Level, Rules}

  defp start(settings) do
    players =
      for id <- [:b, :a], into: %{}, do: {id, %{name: to_string(id), avatar: %{"head" => 0}}}

    context = %{roster: %{players: players, player_order: [:b, :a]}}
    {:ok, %{state: state}} = Arena.start(Arena.new(), settings, context)
    state
  end

  defp game(a, b, settings \\ %{}) do
    start(settings)
    |> update_in([:players, :a], &Map.merge(&1, Level.centre(a)))
    |> update_in([:players, :b], &Map.merge(&1, Level.centre(b)))
  end

  defp fire(state) do
    Enum.reduce(state.players.a.cooldown..0//-1, state, fn left, state ->
      input = %{
        seq: state.tick + 1,
        move: {0, 0},
        aim: 0,
        fire: left == 0,
        reload: false,
        view_tick: state.tick
      }

      {:continue, state} = state |> Arena.input(:a, input) |> Arena.tick()
      state
    end)
  end

  defp finish_impact(state) do
    {:continue, state} = Arena.tick(%{state | tick: state.tick + 17})
    state
  end

  test "batched clicks cannot shorten the interval and idle ticks count toward it" do
    state = game({10, 3}, {14, 3})
    input = %{move: {0, 0}, aim: 0, fire: true, reload: false, view_tick: 0}

    batch = fn state ->
      Enum.reduce(1..10, state, fn n, acc ->
        Arena.input(acc, :a, Map.put(input, :seq, state.players.a.seq + n))
      end)
    end

    {:continue, state} = Arena.tick(batch.(state))
    assert %{shots: [%{hit: :b}], players: %{a: %{ammo: 7, seq: 10}}} = state

    state = Enum.reduce(1..4, state, fn _, state -> elem(Arena.tick(state), 1) end)
    {:continue, state} = Arena.tick(batch.(state))
    assert %{shots: [], players: %{a: %{ammo: 7}}} = state

    {:continue, state} = Arena.tick(state)
    assert %{shots: [%{hit: :b}], players: %{a: %{ammo: 6, seq: 20}, b: %{health: 32}}} = state
  end

  test "both players see the same round winner and only this round's kills" do
    roster = %{host_id: :a}
    state = game({10, 3}, {14, 3}) |> fire() |> fire() |> fire()
    assert %{phase: :impact, result: nil} = Arena.view(state, :a, roster)
    {:continue, before_reveal} = Arena.tick(%{state | tick: state.tick + 16})
    assert is_nil(Arena.view(before_reveal, :b, roster).result)

    {:continue, state} = Arena.tick(before_reveal)
    assert %{winner: :a, phase: :round_over} = Arena.frame(state)
    result = Arena.view(state, :a, roster).result
    assert %{name: "a", animal: "flamingo", kills: 1, match: false, elapsed: 0} = result
    assert ^result = Arena.view(state, :b, roster).result

    {:continue, next} = Arena.tick(%{state | tick: state.resume_at - 1})
    assert is_nil(Arena.view(next, :a, roster).result)
    scores = Arena.view(next, :a, roster).scores
    assert [%{id: :b, alive: true, wins: 0}, %{id: :a, alive: true, wins: 1}] = scores
    assert scores == Arena.view(next, :b, roster).scores

    {:continue, next} = Arena.tick(put_in(next.players.b.alive, false))

    assert %{kills: 0, marks: [], duration: 7500, match: false} =
             Arena.view(finish_impact(next), :a, roster).result
  end

  test "a kill still counts when the victim leaves before the round ends" do
    state = game({10, 3}, {14, 3})
    context = %{roster: %{players: %{c: %{avatar: %{"head" => 1}}}}}
    {:ok, %{state: state}} = Arena.admit_member(state, %{id: :c, name: "c"}, context)
    state = state |> fire() |> fire() |> fire()
    refute state.players.b.alive
    assert state.phase == :playing

    assert [%{id: :b, alive: false}, %{id: :a, alive: true}, %{id: :c, alive: true}] =
             Arena.view(state, :c, %{host_id: :a}).scores

    {:ok, %{state: state}} = Arena.remove_member(state, :b, %{}, %{})
    state = update_in(state.players.c, &Map.merge(&1, Level.centre({14, 3})))
    state = state |> fire() |> fire() |> fire() |> finish_impact()
    roster = %{host_id: :a}
    result = Arena.view(state, :c, roster).result
    assert %{name: "a", kills: 2, marks: [2000, 2180], duration: 7680} = result

    {:continue, late} = Arena.tick(%{state | tick: state.tick + 62})
    assert Arena.view(late, :a, roster).result == %{result | elapsed: 2100}

    {:continue, held} = Arena.tick(%{state | tick: state.tick + 229})
    assert held.phase == :round_over
    assert {:continue, %{phase: :playing, round: 2}} = Arena.tick(held)
  end

  test "the deciding round keeps its result after the match ends and the winner leaves" do
    state = game({10, 3}, {14, 3})
    state = %{state | wins: %{a: 2, b: 1}} |> fire() |> fire() |> fire() |> finish_impact()
    assert %{match: true, kills: 1} = Arena.view(state, :b, %{host_id: :a}).result

    {{:finished, _}, ended} = Arena.tick(%{state | tick: state.resume_at - 1})
    scores = Arena.view(ended, :a, %{host_id: :a}).scores
    assert [%{id: :a, wins: 3}, %{id: :b, wins: 1}] = scores
    {:ok, %{state: ended}} = Arena.remove_member(ended, :a, %{}, %{})

    assert ^scores = Arena.view(ended, :b, %{host_id: :b}).scores

    assert %{name: "a", match: true, kills: 1, elapsed: 7500} =
             Arena.view(ended, :b, %{host_id: :b}).result
  end

  test "a simultaneous elimination has no winner" do
    state =
      game({10, 3}, {14, 3})
      |> put_in([:players, :a, :alive], false)
      |> put_in([:players, :b, :alive], false)

    {:continue, state} = Arena.tick(state)
    assert :draw = Arena.view(state, :a, %{host_id: :a}).result
  end

  test "only the first lethal hit gets credit when two players finish the same target" do
    state = game({10, 3}, {14, 3}) |> fire() |> fire()
    assert %{shots: [%{hit: :b, lethal: false}]} = Arena.frame(state)

    state = put_in(state.players.a.cooldown, 0)
    state = put_in(state, [:players, :c], Map.merge(state.players.a, Level.centre({14, 4})))

    input = %{
      seq: state.tick + 1,
      move: {0, 0},
      aim: 0,
      fire: true,
      reload: false,
      view_tick: state.tick
    }

    {:continue, state} =
      state
      |> Arena.input(:a, input)
      |> Arena.input(:c, %{input | aim: -:math.pi() / 2})
      |> Arena.tick()

    assert %{
             shots: [
               %{shooter: first, hit: :b, lethal: true},
               %{shooter: second, hit: :b, lethal: false}
             ]
           } = Arena.frame(state)

    assert %{^first => %{kills: 1}, ^second => %{kills: 0}} = state.players

    {:ok, %{state: state}} = Arena.remove_member(state, second, %{}, %{})
    {:continue, state} = Arena.tick(state)

    assert %{id: ^first, kills: 1} =
             Arena.view(finish_impact(state), first, %{host_id: first}).result
  end

  test "every player start has room for the full player radius" do
    for {_, map} <- Level.options() do
      %{walls: walls, layout: %{spawns: starts}} = Level.fresh(map)
      assert [_ | _] = starts

      for point <- starts do
        assert Rules.clear?(point, point, walls, :movement)
        assert Rules.settle(point, walls) == point
      end
    end
  end

  test "bots share the eight player limit even when the map has spare starts" do
    state = start(%{map: "twilight_tower", bots: Arena.max_bots()})
    assert map_size(state.bots) == 6
    assert map_size(state.players) == 8
    assert {:error, :arena_full} = Arena.admit_member(state, %{id: :c, name: "c"}, %{})
  end

  test "bots fill only vacant grotto starts and players spawn out of sight each round" do
    state = start(%{map: "santas_grotto", bots: Arena.max_bots()})
    {:continue, reset} = Arena.tick(%{state | phase: :round_over, resume_at: state.tick})
    starts = Level.layout("santas_grotto").spawns

    assert Map.take(state.players.b, [:x, :y]) == hd(starts)
    assert Map.take(reset.players.b, [:x, :y]) == Enum.at(starts, 1)

    candidate = %{id: :c, name: "c"}
    context = %{roster: %{players: %{c: %{avatar: %{"head" => 1}}}}}
    assert {:error, :arena_full} = Arena.admit_member(reset, candidate, context)
    {:ok, %{state: vacancy}} = Arena.remove_member(reset, :a, %{}, %{})
    {:ok, %{state: joined}} = Arena.admit_member(vacancy, candidate, context)
    assert Map.take(joined.players.c, [:x, :y]) == Enum.at(starts, 2)

    for round <- [state, reset] do
      positions = for {_, player} <- round.players, do: Map.take(player, [:x, :y])
      assert Enum.sort(positions) == Enum.sort(starts)
      for a <- positions, b <- positions, a < b, do: refute(Rules.sees?(a, b, round.level.walls))
    end
  end

  test "hunters can navigate from every other start toward the first player" do
    for {_, map} <- Level.options(),
        [target | starts] = Level.layout(map).spawns,
        start <- starts do
      state = game(Level.cell_of(target), Level.cell_of(start), %{map: map})
      {%{b: [input]}, _} = Bots.inputs(%{state | bots: %{b: Bots.hunter()}})
      refute input.move == {0, 0}, "Hunter stranded at #{inspect(start)}"
    end
  end

  test "rotated pieces stop a ray and push a player along the wall normal" do
    wall = %{"from" => [88, 91], "to" => [112, 109], "material" => "wood", "thickness" => 12}

    map = %{
      "version" => 1,
      "walls" => [wall],
      "decals" => [],
      "bounds" => [[0, 0], [200, 0], [200, 200], [0, 200]]
    }

    walls = Arena.Geometry.pieces(map, %{}) |> Enum.with_index()
    assert {40.0, [{_, 40.0}]} = Rules.trace(%{x: 50, y: 100}, 1, 0, walls)
    assert %{x: 88.0, y: 116.0} = Rules.settle(%{x: 94, y: 108}, walls)
  end

  test "glass blocks movement but not vision or damage, and panes past the target survive" do
    state = game({10, 3}, {14, 3})
    %{a: a, b: b} = state.players
    assert Rules.sees?(a, b, state.level.walls)
    refute Rules.clear?(a, b, state.level.walls, :movement)
    assert Rules.settle(%{x: 362, y: 105}, state.level.walls).x == 358
    state = fire(state)
    assert %{broken: [[id, 0]], shots: [%{hit: :b}]} = Arena.frame(state)
    assert %{material: "glass", x: 375.0, y: 105.0} = Enum.at(state.level.layout.pieces, id)
    assert Rules.clear?(a, b, state.level.walls, :movement)
    assert state.players.b.health == 66
    refute Rules.clear?(%{x: 665, y: 105}, %{x: 760, y: 105}, state.level.walls, :movement)
  end

  test "wood splinters on the first shot and opens on the second until the round resets" do
    state = game({10, 7}, {16, 7})
    %{a: a, b: b} = state.players
    refute Rules.sees?(a, b, state.level.walls)
    state = fire(state)
    assert %{broken: [], damage: damage, shots: [%{hit: nil, x2: 369.0}]} = Arena.frame(state)
    assert [{id, 1}] = Map.to_list(damage)
    refute Rules.sees?(a, b, state.level.walls)
    state = fire(state)
    assert %{broken: [[^id, 0]], shots: [%{hit: nil, x2: 369.0}]} = Arena.frame(state)
    assert Rules.sees?(a, b, state.level.walls)
    refute Rules.clear?(%{a | y: 255}, %{b | y: 255}, state.level.walls, :movement)
    {:continue, reset} = Arena.tick(%{state | phase: :round_over, resume_at: state.tick})
    assert %{broken: [], round: 2} = Arena.frame(reset)
    refute Rules.sees?(a, b, reset.level.walls)
  end

  test "both washrooms have accessible cubicles with solid fixtures and private sightlines" do
    walls = Level.fresh().walls

    for {aisle, direction} <- [{947, -1}, {1648, 1}], x <- [645, 735, 825, 915] do
      inside = %{x: x, y: aisle + direction * 56}
      fixture = %{x: x, y: aisle + direction * 101}

      for step <- 0..7 do
        point = %{x: x, y: aisle + direction * step * 8}
        assert Rules.settle(point, walls) == point
      end

      refute Rules.clear?(inside, fixture, walls, :movement)
      refute Rules.sees?(inside, %{inside | x: x + 180}, walls)
    end
  end

  test "the café counter blocks movement on three sides but leaves the barista in sight" do
    walls = Level.fresh().walls
    inside = %{x: 1640, y: 1275}

    for outside <- [%{x: 1500, y: 1275}, %{x: 1640, y: 1110}, %{x: 1640, y: 1440}] do
      assert Rules.sees?(inside, outside, walls)
      refute Rules.clear?(inside, outside, walls, :movement)
    end

    assert Rules.clear?(inside, %{x: 1830, y: 1275}, walls, :movement)
  end

  test "players see over a desk while it still absorbs three hits" do
    state = game({5, 6}, {11, 6})
    %{a: a, b: b} = state.players
    assert Rules.sees?(a, b, state.level.walls)
    refute Rules.clear?(a, b, state.level.walls, :movement)

    state = fire(state)
    assert %{broken: [], shots: [%{hit: nil, x2: 225.0}]} = Arena.frame(state)
    state = fire(state)
    assert %{broken: [], shots: [%{hit: nil}]} = Arena.frame(state)
    state = fire(state)
    assert %{broken: [[id, 0]], shots: [%{hit: nil}]} = Arena.frame(state)
    assert %{material: "desk"} = Enum.at(state.level.layout.pieces, id)
    assert %{shots: [%{hit: :b}]} = state |> fire() |> Arena.frame()
  end

  test "a chair breaks immediately while larger furniture retains cover for two hits" do
    level = Level.fresh()

    for {material, hits} <- [
          {"chair", 1},
          {"beanbag", 1},
          {"pouf", 1},
          {"bistro", 2},
          {"workstation", 3},
          {"sofa", 3},
          {"banquette", 3},
          {"copier", 3},
          {"basin", 2},
          {"toilet", 2},
          {"espresso", 2},
          {"plant", 1}
        ] do
      {piece, id} = Enum.find(level.walls, fn {p, _} -> p.material == material end)
      damaged = Level.damage(level, List.duplicate({id, 90}, hits - 1))
      refute Rules.clear?(piece, piece, damaged.walls, :movement)
      assert %{broken: [[^id, -35]], walls: walls} = Level.damage(damaged, [{id, -35}, {id, 80}])
      assert Rules.clear?(piece, piece, walls, :movement)
    end
  end

  test "the perimeter stays solid" do
    assert %{broken: [], shots: [%{x2: 2070.0}]} =
             game({67, 39}, {64, 39}) |> fire() |> Arena.frame()
  end
end
