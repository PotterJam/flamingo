defmodule Flamingo.GameModes.ArenaTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Arena
  alias Arena.{Bots, Geometry, Grenades, Level, Pickups, Pings, Rules, Tosses}

  defp start(settings, heads \\ %{a: 0, b: 0}) do
    players =
      for id <- [:b, :a],
          into: %{},
          do: {id, %{name: to_string(id), avatar: %{"head" => heads[id]}, connected: true}}

    context = %{roster: %{players: players, player_order: [:b, :a]}}
    {:ok, %{state: state}} = Arena.start(Arena.new(), settings, context)
    state
  end

  defp game(a, b, settings \\ %{}) do
    start(settings)
    |> Map.merge(%{phase: :playing, loading: [], resume_at: nil})
    |> Map.put(:pickups, Pickups.fresh([], %{}))
    |> update_in([:players, :a], &Map.merge(%{&1 | grenades: 1}, Level.centre(a)))
    |> update_in([:players, :b], &Map.merge(%{&1 | grenades: 1}, Level.centre(b)))
  end

  defp pickup(kind, spot) do
    %{Pickups.fresh([], %{}) | active: [Map.put(spot, :kind, kind)]}
  end

  defp fire(state) do
    gun = if state.players.a.weapon == :shotgun, do: Rules.shotgun(), else: Rules.pistol()

    Enum.reduce(state.players.a.cooldown..0//-1, state, fn left, state ->
      input = %{
        seq: state.tick + 1,
        move: {0, 0},
        aim: -Rules.deviation(gun, state.tick + 1),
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

  test "a missing player stops holding up the first countdown on disconnect or after 15 seconds" do
    state = start(%{}) |> Arena.input(:a, :ready)
    {:ok, %{state: offline}} = Arena.connection_changed(state, :b, :offline, %{})
    assert {:continue, %{phase: :countdown}} = Arena.tick(offline)

    {:continue, waiting} = Arena.tick(%{state | tick: 448})
    assert %{phase: :loading, countdown: nil} = Arena.frame(waiting)
    {:continue, countdown} = Arena.tick(waiting)
    assert %{phase: :countdown, countdown: 3} = Arena.frame(countdown)
    assert Arena.input(countdown, :b, :ready) == countdown
  end

  test "every map counts down three seconds without running bots or banking player actions" do
    for {_, map} <- Level.options() do
      state = start(%{map: map, bots: 1, bots_fire: true})
      input = %{move: {1, 0}, aim: 0, fire: true, throw: true, reload: false, view_tick: 0}

      waiting = state |> Arena.input(:a, :ready) |> Arena.input(:a, :ready)
      {:continue, waiting} = waiting |> Arena.input(:a, Map.put(input, :seq, 0)) |> Arena.tick()
      assert %{phase: :loading, countdown: nil} = Arena.frame(waiting)
      assert waiting.players == state.players
      assert waiting.bots == state.bots

      {:continue, initial} = waiting |> Arena.input(:b, :ready) |> Arena.tick()

      ready =
        Enum.reduce(1..90, initial, fn seq, state ->
          seconds = 3 - div(seq - 1, 30)
          assert %{phase: :countdown, countdown: ^seconds} = Arena.frame(state)
          {:continue, next} = state |> Arena.input(:a, Map.put(input, :seq, seq)) |> Arena.tick()

          assert next.players == put_in(initial.players.a.seq, seq).players
          assert next.bots == initial.bots
          assert %{shots: [], grenades: []} = next
          next
        end)

      assert %{phase: :playing, countdown: nil} = Arena.frame(ready)
      {:continue, live} = Arena.tick(ready)
      assert live.players.a == ready.players.a
      refute live.bots == initial.bots
    end
  end

  test "practice targets stay put and an empty shotgun stays empty until reload" do
    state = start(%{practice: :shotgun, bots: 6})

    {:continue, countdown} =
      state |> Arena.input(:a, :ready) |> Arena.input(:b, :ready) |> Arena.tick()

    {:continue, state} = Arena.tick(%{countdown | tick: countdown.resume_at - 1})
    assert %{weapon: :shotgun, ammo: 4} = state.players.b
    targets = Map.take(state.players, Map.keys(state.bots))
    assert map_size(targets) == 6

    input = %{seq: 1, move: {0, 0}, aim: -1.57, fire: true, reload: false, view_tick: 0}
    state = put_in(state.players.b.ammo, 1)
    {:continue, fired} = state |> Arena.input(:b, input) |> Arena.tick()
    assert fired.players.b.ammo == 0
    assert Enum.count(fired.shots, &(&1.flash == :shotgun)) == 1

    {:continue, ready} =
      Enum.reduce(1..21, {:continue, fired}, fn _, {:continue, s} -> Arena.tick(s) end)

    assert ready.players.b.ammo == 0
    reload = %{input | fire: false, reload: true, seq: 2}
    {:continue, refilled} = ready |> Arena.input(:b, reload) |> Arena.tick()
    assert refilled.players.b.ammo == 4
    assert Map.take(ready.players, Map.keys(ready.bots)) == targets
  end

  defp sparring do
    state = %{start(%{practice: :fists}) | phase: :playing, loading: [], resume_at: nil}
    put_in(state.players.a.x, state.players.b.x + 60)
  end

  defp spar(state, clicks, ticks, move \\ {0, 0}) do
    Enum.flat_map_reduce(1..ticks, state, fn seq, state ->
      input = %{
        seq: seq,
        move: move,
        aim: 0,
        fire: seq in clicks,
        reload: false,
        view_tick: 0
      }

      {:continue, next} = state |> Arena.input(:b, input) |> Arena.tick()
      {for(shot <- next.shots, do: {seq, shot.strike, shot.lethal}), next}
    end)
  end

  test "three clicks chain a jab, cross and kick that kill, and the partner gets back up" do
    {hits, state} = spar(sparring(), [1, 3, 10], 20)
    assert hits == [{4, :jab, false}, {11, :cross, false}, {20, :kick, true}]
    assert %{alive: false, death: :melee, health: 0} = state.players.a
    %{x: x, y: y} = state.players.a

    {[], state} = spar(state, [], 59)
    refute state.players.a.alive

    {[], state} = spar(state, [], 1)
    assert %{alive: true, x: ^x, y: ^y, health: 100, weapon: :fists} = state.players.a
    assert %{phase: :playing, round: 1, winner: nil} = state
  end

  test "the partner in fists practice is the same animal as the player" do
    state = start(%{practice: :fists}, %{a: 2, b: 5})
    assert %{a: %{animal: "penguin"}, b: %{animal: "penguin"}} = state.players
  end

  test "a combo delivered in one late burst lands over several ticks, in order and through the glass it breaks" do
    state = sparring()
    %{x: x, y: y} = state.players.b
    {pane, id} = Enum.find(state.level.walls, fn {piece, _} -> piece.material == "glass" end)
    pane = %{pane | x: x + 38, y: y, w: 4, h: 40, c: 1, s: 0}

    burst = fn walls ->
      state =
        for seq <- 1..20, reduce: put_in(state.level.walls, walls) do
          state ->
            fire = seq in [1, 3, 10]
            input = %{seq: seq, move: {0, 0}, aim: 0, fire: fire, reload: false, view_tick: 0}
            Arena.input(state, :b, input)
        end

      {:continue, first} = Arena.tick(state)
      assert first.shots == []

      {shots, _} =
        Enum.flat_map_reduce(1..9, first, fn _, state ->
          {:continue, next} = Arena.tick(state)
          {next.shots, next}
        end)

      for shot <- shots, do: {shot.seq, shot.strike, shot.lethal}
    end

    assert burst.([]) == [{4, :jab, false}, {11, :cross, false}, {20, :kick, true}]
    assert burst.([{pane, id}]) == [{11, :cross, false}, {20, :kick, false}]
  end

  test "someone joining the practice does not stop the fallen from getting up" do
    member = %{id: :c, name: "c"}
    context = %{roster: %{players: %{c: %{avatar: %{"head" => 0}}}}}
    {:ok, %{state: state}} = Arena.admit_member(sparring(), member, context)

    {_, state} = spar(state, [1, 3, 10], 80)
    assert state.players.a.alive
  end

  test "a pause after a punch starts the combo again from the jab" do
    {hits, _state} = spar(sparring(), [1, 40], 50)
    assert hits == [{4, :jab, false}, {43, :jab, false}]
  end

  test "punches need reach and a clear line" do
    state = sparring()
    %{x: x, y: y} = state.players.b

    health = fn distance, walls ->
      state = put_in(state.level.walls, walls)
      {_, state} = spar(put_in(state.players.a.x, x + distance), [1], 8)
      state.players.a.health
    end

    pane = %{
      x: x + 37,
      y: y,
      w: 4,
      h: 200,
      c: 1,
      s: 0,
      material: "glass",
      hits: 1,
      blocks_view: false
    }

    assert health.(74, []) == 66
    assert health.(78, []) == 100
    assert health.(60, [{pane, 0}]) == 100
  end

  defp batter(ammo, spots) do
    state = sparring()
    %{x: x, y: y} = state.players.b

    targets =
      for {id, {dx, dy}} <- spots, do: {id, %{state.players.a | x: x + dx, y: y + dy}}

    batter = %{state.players.b | weapon: :bat, ammo: ammo}
    level = %{state.level | walls: []}
    %{state | players: Map.new([{:b, batter} | targets]), level: level}
  end

  test "a bat kills in two hits, breaks on its fourth and leaves the player with fists" do
    {[{7, :bat, false}, {21, :bat, true}], state} = spar(batter(4, a: {50, 0}), [1, 15], 28)
    assert %{alive: false, death: :melee} = state.players.a
    assert %{weapon: :bat, ammo: 2} = state.players.b

    state = put_in(state.players.a, batter(4, a: {80, 0}).players.a)
    {[{7, :bat, false}, {21, :bat, true}], broken} = spar(state, [1, 15], 21)
    assert [%{broke: true}] = broken.shots
    assert %{weapon: :fists, ammo: 0, strike: :bat} = broken.players.b

    {[], guard} = spar(broken, [], 8)
    assert guard.players.b.strike == nil
    {_, punching} = spar(broken, [1], 9)
    assert punching.players.b.strike == :jab
  end

  test "misses and furniture leave the bat whole, and one swing through two players wears it once" do
    {[], missed} = spar(batter(1, a: {400, 0}), [1, 15, 29], 42)
    assert %{weapon: :bat, ammo: 1} = missed.players.b

    state = batter(4, a: {500, 0})
    %{x: x, y: y} = state.players.b

    {chair, id} =
      Enum.find(Level.fresh("twilight_tower").walls, fn {p, _} -> p[:sprite] == "chair" end)

    state = put_in(state.level.walls, [{%{chair | x: x + 45, y: y, c: 1, s: 0}, id}])
    {[], smashed} = spar(state, [1], 14)
    assert [_] = smashed.level.broken
    assert smashed.players.b.ammo == 4

    {[_, _], swept} = spar(batter(4, a: {45, 0}, c: {35, 40}), [1], 14)
    assert %{a: %{health: 50}, b: %{ammo: 3}, c: %{health: 50}} = swept.players
  end

  test "bats and punches keep running speed, and standing strikes step forward" do
    batter = batter(4, a: {120, 0})
    x = batter.players.b.x

    {[{7, :bat, false}], ran} = spar(batter, [1], 14, {1, 0})
    assert ran.players.b.x == x + 14 * 8
    {[], stood} = spar(batter, [1], 14)
    assert_in_delta stood.players.b.x, x + 16, 0.001

    boxer = put_in(batter.players.b.weapon, :fists)
    {[{4, :jab, false}], punched} = spar(put_in(boxer.players.a.x, x + 60), [1], 6, {1, 0})
    assert punched.players.b.x == x + 6 * 8
    {_, stepped} = spar(boxer, [1], 6)
    assert_in_delta stepped.players.b.x, x + 22, 0.001
  end

  test "throwing a bat mid-swing stops the swing" do
    {[], state} = spar(batter(4, a: {50, 0}), [1], 5)

    toss = %{
      seq: 6,
      move: {0, 0},
      aim: 3.14,
      fire: false,
      reload: false,
      toss: true,
      view_tick: 0
    }

    {:continue, state} = state |> Arena.input(:b, toss) |> Arena.tick()
    assert %{weapon: :fists, strike: nil} = state.players.b
    {hits, _} = spar(state, [], 10)
    assert hits == []
  end

  test "the kick hits everyone in its sweep and nobody behind, while a punch hits only the nearest" do
    state = sparring()
    %{x: x, y: y} = state.players.b

    hurt = fn strike, spots ->
      {chair, id} = Enum.find(state.level.walls, fn {piece, _} -> piece[:sprite] == "chair" end)
      chair = %{chair | x: x + 40, y: y + 44, c: 1, s: 0}

      crowd =
        for {spot, {dx, dy}} <- spots,
            into: %{},
            do: {spot, %{state.players.a | x: x + dx, y: y + dy}}

      state = put_in(state.level.walls, [{chair, id}])
      player = Map.merge(state.players.b, %{strike: strike, swing: 2})
      {_, state} = spar(%{state | players: Map.put(crowd, :b, player)}, [], 4)

      {Enum.sort(for {spot, %{health: 66}} <- state.players, do: spot),
       length(state.level.broken)}
    end

    spots = %{ahead: {45, 0}, beyond: {55, 0}, beside: {5, 45}, behind: {-20, 0}}
    assert hurt.(:kick, spots) == {[:ahead, :beside, :beyond], 1}
    assert hurt.(:jab, spots) == {[:ahead], 0}
  end

  test "every aimed weapon hits a runner where the attacker saw them, without pulling them back" do
    state = game({10, 3}, {14, 3})
    state = put_in(state.level.walls, [])
    %{x: x, y: y} = state.players.a
    state = update_in(state.players.b, &%{&1 | x: x + 50, y: y - 20})
    still = %{move: {0, 0}, aim: 0, fire: false, reload: false, view_tick: 0}

    running =
      Enum.reduce(1..8, state, fn seq, state ->
        input = Map.merge(still, %{seq: seq, move: {0, 1}})
        {:continue, state} = state |> Arena.input(:b, input) |> Arena.tick()
        state
      end)

    attack = fn weapon, extra, ticks, view ->
      aim = if weapon == :pistol, do: -Rules.deviation(Rules.pistol(), 1), else: 0

      Enum.reduce(1..ticks, put_in(running.players.a.weapon, weapon), fn seq, state ->
        input = Map.merge(still, %{seq: seq, aim: aim, view_tick: view + seq - 1})
        input = if seq == 1, do: Map.merge(input, extra), else: input
        {:continue, state} = state |> Arena.input(:a, input) |> Arena.tick()
        state
      end).players.b
    end

    behind = running.tick - 6
    assert %{health: 66} = attack.(:pistol, %{fire: true}, 1, behind)
    assert %{health: 100} = attack.(:pistol, %{fire: true}, 1, running.tick)
    assert %{stun: 15} = attack.(:shotgun, %{toss: true}, 1, behind)
    assert %{stun: 0} = attack.(:shotgun, %{toss: true}, 1, running.tick)
    assert %{health: 66, x: pushed, y: kept} = attack.(:fists, %{fire: true}, 4, behind - 3)
    assert %{health: 100} = attack.(:fists, %{fire: true}, 4, running.tick)
    assert pushed >= x + 50
    assert kept > y + 30
  end

  test "strikes break glass and furniture within reach but never walls" do
    state = sparring()
    %{x: x, y: y} = state.players.b
    state = put_in(state.players.a.x, x + 500)

    broken = fn find, clicks ->
      {piece, id} = Enum.find(state.level.walls, fn {piece, _} -> find.(piece) end)
      piece = %{piece | x: x + 20 + piece.w / 2, y: y, c: 1, s: 0}
      {_, state} = spar(put_in(state.level.walls, [{piece, id}]), clicks, 40)
      Enum.map(state.level.broken, &(hd(&1) == id))
    end

    assert broken.(&(&1.material == "glass"), [1]) == [true]
    assert broken.(&(&1[:sprite] == "desk"), [1, 3]) == []
    assert broken.(&(&1[:sprite] == "desk"), [1, 3, 10]) == [true]
    assert broken.(&(&1.material == "wood" and &1.hits == 2), [1, 3, 10]) == []
    assert broken.(&(&1.material == "concrete"), [1, 3, 10]) == []
  end

  test "a thrown gun leaves its owner with fists and stuns for half a second without damage" do
    for {weapon, ammo} <- [pistol: 5, pistol: 0, shotgun: 4, bat: 2] do
      state = game({10, 3}, {13, 3})
      state = put_in(state.level.walls, [])
      state = update_in(state.players.a, &%{&1 | weapon: weapon, ammo: ammo})
      toss = %{seq: 1, move: {0, 0}, aim: 0, fire: false, reload: false, toss: true, view_tick: 0}
      {:continue, flying} = state |> Arena.input(:a, toss) |> Arena.tick()
      assert %{weapon: :fists, ammo: 0, grenades: 1} = flying.players.a
      assert [%{kind: ^weapon, flight: 5, ammo: ^ammo, x: x}] = Arena.frame(flying).pickups
      assert x == state.players.a.x + 50

      {:continue, hit} = Arena.tick(flying)
      assert %{stun: 15, health: 100, weapon: :pistol, x: x} = hit.players.b
      assert [%{kind: ^weapon, ammo: ^ammo}] = Arena.frame(hit).pickups

      move = %{move: {1, 0}, aim: 0, fire: true, reload: false, throw: true, view_tick: 0}

      recovered =
        Enum.reduce(1..15, hit, fn seq, s ->
          {:continue, next} = s |> Arena.input(:b, Map.put(move, :seq, seq)) |> Arena.tick()
          assert %{x: ^x, weapon: :pistol, ammo: 12, grenades: 1} = next.players.b
          next
        end)

      {:continue, free} = recovered |> Arena.input(:b, Map.put(move, :seq, 16)) |> Arena.tick()
      assert free.players.b.x == x + 8
      assert %{ammo: 11, grenades: 0} = free.players.b
    end
  end

  test "an empty pistol never refills, and only fists or an empty gun can take a new one" do
    state = game({10, 3}, {14, 3}, %{bullets: 3})
    assert state.players.a.ammo == 3

    dry = 1..3 |> Enum.reduce(state, fn _, state -> fire(state) end)
    waited = Enum.reduce(1..60, dry, fn _, state -> elem(Arena.tick(state), 1) end)
    assert %{weapon: :pistol, ammo: 0} = waited.players.a
    assert %{shots: []} = fire(waited)

    for {held, kind, taken} <- [
          {%{weapon: :pistol, ammo: 1}, :shotgun, %{weapon: :pistol, ammo: 1}},
          {%{weapon: :pistol, ammo: 0}, :shotgun, %{weapon: :shotgun, ammo: 4}},
          {%{weapon: :bat, ammo: 1}, :pistol, %{weapon: :bat, ammo: 1}},
          {%{weapon: :pistol, ammo: 0}, :bat, %{weapon: :bat, ammo: 4}},
          {%{weapon: :shotgun, ammo: 0}, :pistol, %{weapon: :pistol, ammo: 12}},
          {%{weapon: :fists, ammo: 0}, :pistol, %{weapon: :pistol, ammo: 12}}
        ] do
      spot = Map.take(state.players.a, [:x, :y])
      ready = update_in(state.players.a, &Map.merge(&1, held))
      {:continue, next} = Arena.tick(%{ready | pickups: pickup(kind, spot)})
      assert Map.take(next.players.a, [:weapon, :ammo]) == taken
    end
  end

  test "infinite magazines reload an empty pistol by itself and a part-used one on request" do
    still = %{move: {0, 0}, aim: 0, fire: false, reload: false, view_tick: 0}

    press = fn state, ticks, action ->
      Enum.reduce(1..ticks, state, fn _, state ->
        input = still |> Map.merge(action) |> Map.put(:seq, state.players.a.seq + 1)
        {:continue, state} = state |> Arena.input(:a, input) |> Arena.tick()
        state
      end)
    end

    state = game({10, 3}, {14, 11}, %{bullets: 3, magazines: :infinite})
    empty = Enum.reduce(1..3, state, fn _, state -> fire(state) end)
    assert %{weapon: :pistol, ammo: 0} = empty.players.a

    loading = press.(empty, 35, %{})
    assert %{ammo: 0} = loading.players.a
    full = press.(loading, 1, %{})
    assert %{ammo: 12} = full.players.a

    used = fire(full)
    assert %{ammo: 11} = press.(used, 60, %{}).players.a
    reloading = press.(used, 1, %{reload: true})
    assert %{ammo: 11} = press.(reloading, 30, %{fire: true}).players.a
    assert %{ammo: 12} = press.(reloading, 36, %{}).players.a

    limited = put_in(used.settings.magazines, 1)
    assert %{ammo: 11} = press.(limited, 60, %{reload: true}).players.a

    shotgun = update_in(used.players.a, &%{&1 | weapon: :shotgun, ammo: 1, cooldown: 0})

    assert %{weapon: :shotgun, ammo: 0} =
             shotgun |> fire() |> press.(60, %{reload: true}) |> get_in([:players, :a])

    at = Map.take(empty.players.a, [:x, :y])
    {:continue, swapped} = Arena.tick(%{empty | pickups: pickup(:shotgun, at)})
    assert %{weapon: :shotgun, ammo: 4} = press.(swapped, 60, %{}).players.a
  end

  test "a burst of inputs throws and punches no faster than two inputs a tick" do
    state = game({10, 3}, {11, 3})
    state = put_in(state.level.walls, [])
    state = put_in(state.players.b.x, state.players.a.x + 40)
    state = update_in(state.players.b, &%{&1 | y: state.players.a.y})
    input = %{move: {0, 0}, aim: 0, fire: true, reload: false, view_tick: 0}

    burst =
      Enum.reduce(1..22, state, fn seq, state ->
        Arena.input(state, :a, Map.merge(input, %{seq: seq, toss: seq == 1, aim: :math.pi()}))
      end)

    seqs =
      Enum.scan(1..11, burst, fn _, state -> elem(Arena.tick(state), 1) end)
      |> Enum.map(& &1.players.a.seq)

    assert seqs == Enum.to_list(2..22//2)
  end

  test "a click made with another weapon in hand neither fires nor throws the one just taken" do
    state = game({10, 3}, {14, 3})
    state = update_in(state.players.a, &%{&1 | weapon: :shotgun, ammo: 4})
    click = %{seq: 1, move: {0, 0}, aim: 0, reload: false, view_tick: 0}

    for {held, action, ammo, weapon} <- [
          {:fists, %{fire: true}, 4, :shotgun},
          {:pistol, %{fire: false, toss: true}, 4, :shotgun},
          {:shotgun, %{fire: true}, 3, :shotgun},
          {:shotgun, %{fire: false, toss: true}, 0, :fists}
        ] do
      input = click |> Map.merge(action) |> Map.put(:weapon, held)
      {:continue, next} = state |> Arena.input(:a, input) |> Arena.tick()
      assert %{ammo: ^ammo, weapon: ^weapon} = next.players.a
    end
  end

  test "being stunned or taking a gun mid-punch ends the punch so the player can move" do
    state = game({10, 3}, {13, 3})
    state = put_in(state.level.walls, [])
    state = update_in(state.players.a, &%{&1 | weapon: :fists, ammo: 0})
    punch = %{seq: 1, move: {0, 0}, aim: 0, fire: true, reload: false, view_tick: 0}
    {:continue, swinging} = state |> Arena.input(:a, punch) |> Arena.tick()
    assert swinging.players.a.strike == :jab

    thrown = Tosses.launch(:b, %{swinging.players.b | x: swinging.players.a.x - 40}, 0)
    stunned = %{swinging | tosses: [%{thrown | aim: 0}]}
    armed = %{swinging | pickups: pickup(:pistol, Map.take(swinging.players.a, [:x, :y]))}

    for {state, weapon, wait} <- [{stunned, :fists, 16}, {armed, :pistol, 1}] do
      waited = Enum.reduce(1..wait, state, fn _, state -> elem(Arena.tick(state), 1) end)
      assert %{weapon: ^weapon, strike: nil, stun: 0, x: x} = waited.players.a
      walk = %{punch | seq: 2, move: {0, 1}, fire: false}
      {:continue, walked} = waited |> Arena.input(:a, walk) |> Arena.tick()
      assert %{x: ^x} = walked.players.a
      assert walked.players.a.y == waited.players.a.y + 8
    end
  end

  test "a dash locks its direction, holds fire and recharges before the next one" do
    state = game({10, 3}, {13, 3})
    state = put_in(state.level.walls, [])
    start = state.players.a.x

    input = %{
      move: {1, 0},
      aim: 0,
      fire: true,
      throw: true,
      dash: true,
      reload: false,
      view_tick: 0
    }

    step = fn state, seq, move ->
      {:continue, next} =
        state |> Arena.input(:a, %{input | move: move} |> Map.put(:seq, seq)) |> Arena.tick()

      next
    end

    launched = step.(state, 1, {1, 0})
    landed = Enum.reduce(2..6, launched, &step.(&2, &1, {0, -1}))
    assert landed.players.a.x == start + 6 * 24
    assert landed.players.a.y == state.players.a.y
    assert %{ammo: 12, grenades: 1} = landed.players.a

    rested = Enum.reduce(7..43, landed, &step.(&2, &1, {0, 0}))
    assert %{ammo: ammo, grenades: 0, x: x} = rested.players.a
    assert ammo < 12
    assert x == landed.players.a.x
    assert step.(rested, 44, {-1, 0}).players.a.x == x - 24

    batter = update_in(state.players.a, &%{&1 | weapon: :bat, ammo: 4})
    shorter = Enum.reduce(1..6, batter, &step.(&2, &1, {1, 0}))
    assert_in_delta shorter.players.a.x, start + 0.8 * 6 * 24, 0.001
    assert_in_delta step.(shorter, 7, {1, 0}).players.a.x, shorter.players.a.x + 8, 0.001
  end

  test "a knockdown ends a dash instead of resuming it when the player gets up" do
    state = game({10, 3}, {14, 3})
    state = put_in(state.level.walls, [])
    input = %{move: {0, 0}, aim: 0, fire: false, reload: false, view_tick: 0}
    dash = Map.merge(input, %{seq: 1, move: {0, 1}, dash: true})

    {:continue, dashing} = state |> Arena.input(:b, dash) |> Arena.tick()
    assert dashing.players.b.y == state.players.b.y + 24

    %{x: x, y: y} = dashing.players.b
    thrown = %{Tosses.launch(:a, state.players.a, dashing.tick) | x: x - 40, y: y, aim: 0}
    {:continue, hit} = Arena.tick(%{dashing | tosses: [thrown]})
    assert hit.players.b.stun == 15

    up = Enum.reduce(1..15, hit, fn _, state -> elem(Arena.tick(state), 1) end)
    {:continue, free} = up |> Arena.input(:b, Map.put(input, :seq, 2)) |> Arena.tick()
    assert %{stun: 0, x: ^x, y: ^y} = free.players.b
  end

  test "a dash cannot skip over a thin pane" do
    state = game({10, 3}, {13, 3})
    %{x: x, y: y} = state.players.a

    pane = %{
      x: x + 40,
      y: y,
      w: 6,
      h: 200,
      c: 1,
      s: 0,
      material: "glass",
      hits: 1,
      blocks_view: false
    }

    state = put_in(state.level.walls, [{pane, 0}])
    input = %{seq: 1, move: {1, 0}, aim: 0, fire: false, dash: true, reload: false, view_tick: 0}

    stopped =
      Enum.reduce(1..6, state, fn seq, state ->
        {:continue, next} = state |> Arena.input(:a, %{input | seq: seq}) |> Arena.tick()
        next
      end)

    assert stopped.players.a.x == x + 40 - 3 - Rules.radius()
  end

  test "grazing shots and thrown guns hit up to their respective edges" do
    state = game({10, 3}, {13, 3})
    state = put_in(state.level.walls, [])
    toss = %{seq: 1, move: {0, 0}, aim: 0, fire: false, reload: false, toss: true, view_tick: 0}

    for {offset, health, stun} <- [{15, 66, 15}, {15.1, 100, 15}, {25, 100, 15}, {25.1, 100, 0}] do
      target = put_in(state.players.b.y, state.players.a.y + offset)
      assert fire(target).players.b.health == health

      armed = put_in(target.players.a.weapon, :shotgun)
      {:continue, flying} = armed |> Arena.input(:a, toss) |> Arena.tick()
      {:continue, next} = Arena.tick(flying)
      assert next.players.b.stun == stun
    end
  end

  test "a thrower must leave and re-enter a close drop even with batched movement" do
    state = game({10, 3}, {11, 3})
    state = put_in(state.players.a.weapon, :shotgun)
    state = put_in(state.players.b.x, state.players.a.x + 28)
    toss = %{seq: 1, move: {0, 0}, aim: 0, fire: false, reload: false, toss: true, view_tick: 0}
    {:continue, hit} = state |> Arena.input(:a, toss) |> Arena.tick()
    back = %{toss | seq: 2, move: {-1, 0}, toss: false}
    away = hit |> Arena.input(:a, back) |> Arena.input(:a, %{back | seq: 3})
    {:continue, outside} = Arena.tick(away)
    assert outside.players.a.weapon == :fists

    for state <- [away, outside] do
      {:continue, turning} =
        state |> Arena.input(:a, %{back | seq: 4, move: {1, 0}}) |> Arena.tick()

      {:continue, returned} = Arena.tick(turning)
      assert returned.players.a.weapon == :shotgun
    end
  end

  test "a throw travels ten tiles and leaves room for the pickup beside a wall" do
    state = game({10, 7}, {10, 10})
    state = put_in(state.players.a.weapon, :shotgun)
    %{x: x, y: y} = state.players.a
    wall = %{x: x + 320, y: y, w: 20, h: 120, c: 1, s: 0}
    toss = %{seq: 1, move: {0, 0}, aim: 0, fire: false, reload: false, toss: true, view_tick: 0}

    for {walls, reach} <- [{[], 300}, {[{wall, 0}], 286}] do
      state = put_in(state.level.walls, walls)
      state = Arena.input(state, :a, toss)
      landed = Enum.reduce(1..6, state, fn _, s -> elem(Arena.tick(s), 1) end)
      assert [%{x: at}] = landed.pickups.active
      assert at == x + reach
    end
  end

  test "a banked throw can stun a player off the original line" do
    state = game({10, 7}, {10, 11})
    state = put_in(state.players.a.weapon, :shotgun)
    %{x: x, y: y} = state.players.a
    wall = %{x: x + 76, y: y, w: 20, h: 360, c: 1, s: 0}
    state = put_in(state.level.walls, [{wall, 0}])

    toss = %{
      seq: 1,
      move: {0, 0},
      aim: :math.pi() / 4,
      fire: false,
      reload: false,
      toss: true,
      view_tick: 0
    }

    state = Arena.input(state, :a, toss)

    {:continue, outbound} = Arena.tick(state)
    {:continue, bounced} = Arena.tick(outbound)
    assert [%{x: bx, y: by}] = bounced.tosses
    assert_in_delta bx, x + 60, 0.01
    assert_in_delta by, y + 60, 0.01

    {:continue, returning} = Arena.tick(bounced)
    assert [%{x: rx, y: ry}] = returning.tosses
    assert rx < bx and ry > by
    assert returning.players.b.stun == 0

    landed = Enum.reduce(1..3, returning, fn _, s -> elem(Arena.tick(s), 1) end)
    assert landed.players.b.stun > 0
  end

  test "cover rebounds throws and only loaded drops can be recovered with their remaining shells" do
    for ammo <- [0, 2] do
      state = game({10, 7}, {14, 7})
      state = update_in(state.players.a, &%{&1 | weapon: :shotgun, ammo: ammo, cooldown: 21})
      toss = %{seq: 1, move: {0, 0}, aim: 0, fire: false, reload: false, toss: true, view_tick: 0}
      state = Arena.input(state, :a, toss)

      {:continue, landed} =
        Enum.reduce(1..12, {:continue, state}, fn _, {:continue, s} -> Arena.tick(s) end)

      assert [%{ammo: ^ammo, x: x} = drop] = Arena.frame(landed).pickups
      assert x < state.players.a.x
      assert landed.players.b.stun == 0
      {:continue, next} = Arena.tick(put_in(landed.players.a.x, x - 12))

      if ammo == 0 do
        assert next.players.a.weapon == :fists
        assert %{pickups: [^drop], collected: []} = Arena.frame(next)
      else
        assert %{weapon: :shotgun, ammo: 2} = next.players.a
        taken = %{player: :a, kind: :shotgun, x: drop.x, y: drop.y}
        assert %{pickups: [], collected: [^taken]} = Arena.frame(next)
      end
    end
  end

  test "one shell spreads across nearby players and stops at the range limit" do
    state = game({10, 3}, {11, 3})
    state = update_in(state.players.a, &%{&1 | weapon: :shotgun, ammo: 4})
    state = put_in(state.level.walls, [])

    for {distance, health} <- [
          {30, 0},
          {60, 0},
          {90, 0},
          {120, 0},
          {140, 0},
          {150, 0},
          {160, 1},
          {180, 72},
          {209, 80},
          {245, 80},
          {254, 80},
          {255, 100}
        ] do
      next = state |> put_in([:players, :b, :x], state.players.a.x + distance) |> fire()
      assert %{a: %{ammo: 3, cooldown: 21}, b: %{health: ^health}} = next.players
      assert length(next.shots) == 9
      if distance == 60, do: assert(Enum.sum_by(next.shots, & &1.damage) == 200)
      kills = if health == 0, do: 1, else: 0
      assert Enum.count(next.shots, & &1.lethal) == kills
      assert next.players.a.kills == kills
    end
  end

  test "death uses the whole shell's hit count for each victim even when the first pellet kills" do
    state = game({10, 3}, {14, 3})
    state = update_in(state.players.a, &%{&1 | weapon: :shotgun, ammo: 4})
    state = put_in(state.level.walls, [])
    state = put_in(state.players.b.health, 1)
    other = %{state.players.b | y: state.players.b.y + 40}
    next = state |> put_in([:players, :c], other) |> fire()

    assert %{b: 3, c: 2} = Enum.frequencies_by(next.shots, & &1.hit)
    assert %{a: %{kills: 2}, b: %{death: :blast}, c: %{death: :shot}} = next.players
    assert next.blasts == []
  end

  test "a single shell can break multiple wood panels without passing through them" do
    state = game({10, 7}, {14, 7})
    state = update_in(state.players.a, &%{&1 | weapon: :shotgun, ammo: 4})
    next = fire(state)

    assert next.players.b.health == 100
    assert length(next.level.broken) > 1
    assert Enum.all?(next.shots, &(&1.x2 <= 369.01))
  end

  test "the same input rotates the pistol and the whole shotgun fan by their predicted angles" do
    state = game({10, 3}, {14, 3})
    input = %{seq: 5, move: {0, 0}, aim: 0, fire: true, reload: false, view_tick: 0}

    for {weapon, expected} <- [pistol: 0.0327614331, shotgun: 0.01638071655] do
      armed = put_in(state.players.a.weapon, weapon)
      {:continue, fired} = armed |> Arena.input(:a, input) |> Arena.tick()
      [centre] = Enum.filter(fired.shots, &(&1.flash == weapon))
      assert_in_delta :math.atan2(centre.y2 - centre.y1, centre.x2 - centre.x1), expected, 1.0e-9
    end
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
    assert %{shots: [%{hit: :b}], players: %{a: %{ammo: 11, seq: 10}}} = state

    state = Enum.reduce(1..3, state, fn _, state -> elem(Arena.tick(state), 1) end)
    {:continue, state} = Arena.tick(batch.(state))
    assert %{shots: [], players: %{a: %{ammo: 11}}} = state

    {:continue, state} = Arena.tick(state)
    assert %{shots: [%{hit: :b}], players: %{a: %{ammo: 10, seq: 20}, b: %{health: 32}}} = state
  end

  test "flooding moves cannot outrun the clock beyond one burst of lag" do
    state = game({10, 3}, {14, 3})
    state = put_in(state.level.walls, [])
    start = state.players.a.x

    flood = fn state ->
      state =
        Enum.reduce(1..44, state, fn n, state ->
          input = %{
            seq: state.players.a.seq + n,
            move: {1, 0},
            aim: 0,
            fire: false,
            reload: false
          }

          Arena.input(state, :a, input)
        end)

      elem(Arena.tick(state), 1)
    end

    first = flood.(state)
    assert %{x: x, seq: 44} = first.players.a
    assert x == start + 176

    later = Enum.reduce(1..30, first, fn _, state -> flood.(state) end)
    assert later.players.a.x == start + 176 + 240
  end

  test "flooding dashes spend the same allowance as moves" do
    state = game({10, 3}, {14, 3})
    state = put_in(state.level.walls, [])
    move = %{move: {1, 0}, aim: 0, fire: false, reload: false, dash: true}

    flooded = Enum.reduce(1..44, state, &Arena.input(&2, :a, Map.put(move, :seq, &1)))
    {:continue, next} = Arena.tick(flooded)

    assert next.players.a.x == state.players.a.x + 6 * 24 + 16 * 8
  end

  test "moves delayed by a lag spike all count, again and again" do
    state = game({10, 3}, {14, 3})
    state = put_in(state.level.walls, [])
    move = %{move: {1, 0}, aim: 0, fire: false, reload: false}

    lagged =
      Enum.reduce(1..210, state, fn seq, state ->
        state = Arena.input(state, :a, Map.put(move, :seq, seq))
        if rem(seq, 21) == 0, do: deliver(state), else: hold(state)
      end)

    assert lagged.players.a.x == state.players.a.x + 210 * 8
  end

  defp hold(state) do
    {:continue, next} = Arena.tick(%{state | inputs: %{}})
    %{next | inputs: state.inputs}
  end

  defp deliver(state), do: elem(Arena.tick(state), 1)

  test "a throw queued with an early shot executes once on the first ready tick" do
    state = game({10, 3}, {14, 3}) |> fire()
    state = Enum.reduce(1..3, state, fn _, state -> elem(Arena.tick(state), 1) end)
    both = %{seq: 6, move: {0, 0}, aim: 0, fire: true, throw: true, reload: false, view_tick: 4}

    {:continue, waiting} = state |> Arena.input(:a, both) |> Arena.tick()
    assert %{shots: [], grenades: [], players: %{a: %{ammo: 11, grenades: 1}}} = waiting

    {:continue, ready} = Arena.tick(waiting)

    assert %{
             shots: [%{hit: :b}],
             grenades: [%{seq: 6}],
             players: %{a: %{ammo: 10, grenades: 0, seq: 6}}
           } = ready

    assert {:continue, %{shots: [], grenades: [%{seq: 6}]}} = Arena.tick(ready)
  end

  defp toss(state, move) do
    input = %{seq: state.tick + 1, move: move, aim: 0, throw: true, fire: false, reload: false}
    {:continue, state} = state |> Arena.input(:a, input) |> Arena.tick()
    state
  end

  test "a throw inherits the player's actual strafe and spends the only grenade" do
    state = game({10, 11}, {18, 11}) |> toss({0, 1})
    assert [%{x: x, y: y}] = state.grenades
    assert y - state.players.a.y == 8
    assert x > state.players.a.x
    assert state.players.a.grenades == 0
    assert [%{seq: 1}] = toss(state, {0, 0}).grenades
  end

  test "a grenade bounces off standing and running players but passes its thrower" do
    thrower = %{x: 0, y: 0, aim: 0, seq: 1}
    launch = Grenades.launch(:a, thrower, thrower)
    speed = 1960 / 30
    wall = {%{x: 110, y: 0, w: 20, h: 100, c: 1, s: 0}, 0}
    own = {:a, thrower, thrower}
    standing = &{:b, &1, &1}

    for {name, walls, bodies, bounced, vx} <- [
          {"thrower", [], [own], false, speed * 0.9 * 0.9},
          {"standing", [], [own, standing.(%{x: 110, y: 0})], true, -speed * 0.9 * 0.3},
          {"wide", [], [standing.(%{x: 110, y: 20.1})], false, speed * 0.9 * 0.9},
          {"wall first", [wall], [standing.(%{x: 130, y: 0})], true, -speed * 0.9 * 0.84}
        ] do
      {[grenade], []} = Grenades.step([launch], walls, bodies)
      {[grenade], []} = Grenades.step([grenade], walls, bodies)
      assert {name, grenade.bounced} == {name, bounced}
      assert_in_delta grenade.vx, vx, 0.001
    end

    {[met], []} = Grenades.step([launch], [], [{:b, %{x: 80, y: 0}, %{x: 72, y: 0}}])
    assert_in_delta met.vx, -8 - (speed + 8) * 0.3, 0.001

    {[glanced], []} = Grenades.step([launch], [], [standing.(%{x: 30, y: 12})])
    assert_in_delta glanced.vx, -speed * 0.28 * 0.3, 0.001
    assert_in_delta glanced.vy, -speed * 0.96 * 0.3, 0.001
  end

  test "a match grenade rebounds off an opponent, not a thrower backing away on late inputs" do
    state = game({10, 11}, {14, 11})
    {:continue, hit} = state |> toss({0, 0}) |> Arena.tick()
    assert [%{bounced: true, vx: vx, x: x}] = hit.grenades
    assert vx < 0 and x < hit.players.b.x

    back = %{seq: 1, move: {-1, 0}, aim: 0, fire: false, reload: false}
    late = Enum.reduce(1..5, state, &Arena.input(&2, :a, %{back | seq: &1}))

    {:continue, thrown} =
      late |> Arena.input(:a, Map.merge(back, %{seq: 6, throw: true})) |> Arena.tick()

    assert [%{bounced: false, vx: vx}] = thrown.grenades
    assert vx > 0
  end

  test "a thrown grenade follows the shared path off a rotated wall" do
    %{wall: wall, aim: aim, stride: stride, path: path} =
      "test/support/fixtures/arena_throw.json" |> File.read!() |> Jason.decode!(keys: :atoms)

    thrower = %{x: 0, y: 0, aim: aim, seq: 1}
    grenade = Grenades.launch(:a, %{x: -stride.x, y: -stride.y}, thrower)

    Enum.reduce(path, grenade, fn [x, y], grenade ->
      {[grenade], []} = Grenades.step([grenade], [{wall, 0}], [])
      assert_in_delta grenade.x, x, 0.001
      assert_in_delta grenade.y, y, 0.001
      grenade
    end)
  end

  test "only the closest living player with room gets the pickup" do
    spot = Level.centre({5, 3})
    state = game({5, 3}, {5, 3})
    {:continue, state} = Arena.tick(%{state | pickups: pickup(:grenade, spot)})
    assert [%{kind: :grenade}] = Arena.frame(state).pickups

    a = %{state.players.a | grenades: 0, x: spot.x + 20}
    b = %{state.players.b | grenades: 0, x: spot.x + 5}
    dead = %{b | alive: false, x: spot.x}
    {:continue, state} = Arena.tick(%{state | players: %{a: a, b: b, dead: dead}})

    assert %{a: ^a, b: %{grenades: 1}, dead: ^dead} = state.players
    taken = %{player: :b, kind: :grenade, x: spot.x, y: spot.y}
    assert %{pickups: [], collected: [^taken]} = Arena.frame(state)

    for phase <- [:playing, :round_over] do
      {:continue, next} = Arena.tick(%{state | phase: phase, resume_at: state.tick + 10})
      assert Arena.frame(next).collected == []
    end
  end

  test "a medkit stays for healthy players and fully heals a hurt or critical player on contact" do
    state = game({5, 3}, {5, 3})
    {:continue, state} = Arena.tick(%{state | pickups: pickup(:medkit, Level.centre({5, 3}))})
    assert [%{kind: :medkit}] = Arena.frame(state).pickups

    for health <- [66, 32] do
      {:continue, healed} = Arena.tick(put_in(state.players.b.health, health))
      assert healed.players.b.health == Rules.max_health()
      assert Arena.frame(healed).pickups == []
    end
  end

  test "crossing the edge of a pickup counts even when movement arrives in a batch" do
    state = game({10, 3}, {14, 3})
    a = %{state.players.a | grenades: 0}
    spot = %{x: a.x + 8, y: a.y + 25}
    state = %{state | players: %{state.players | a: a}, pickups: pickup(:grenade, spot)}
    first = %{seq: 1, move: {1, 0}, aim: 0, fire: false, reload: false}
    second = %{first | seq: 2}
    moving = Arena.input(state, :a, first)
    {:continue, midway} = Arena.tick(moving)
    {:continue, separate} = Arena.tick(Arena.input(midway, :a, second))
    {:continue, batched} = Arena.tick(Arena.input(moving, :a, second))

    for result <- [separate, batched] do
      assert result.players.a.x == a.x + 16
      assert result.players.a.grenades == 1
      assert Arena.frame(result).pickups == []
    end

    full = put_in(moving.players.a.grenades, 1)
    {:continue, late} = Arena.tick(Arena.input(full, :a, Map.put(second, :throw, true)))
    assert late.players.a.grenades == 0
    assert Arena.frame(late).pickups == Arena.frame(full).pickups
  end

  defp stocked(pool, players, level, stage \\ :opening, ticks) do
    Enum.reduce(ticks, pool, fn tick, pool ->
      {pool, _} = Pickups.step(pool, players, level, stage, tick)
      pool
    end)
  end

  test "weapons fill spots nobody is near or can see, with more out for more players" do
    level = Level.fresh()
    fighter = start(%{}).players.a

    for {alive, weapons} <- [{2, 3}, {3, 4}, {5, 4}, {6, 5}, {8, 5}] do
      players =
        for {at, id} <- Enum.with_index(Enum.take(level.layout.spawns, 8)),
            into: %{},
            do: {id, %{fighter | alive: id < alive} |> Map.merge(at)}

      living = for {_, %{alive: true} = p} <- players, do: p

      %{active: active} =
        stocked(Pickups.fresh(level.layout.pickups, players), players, level, 1..1)

      assert length(active) == weapons
      assert Enum.uniq_by(active, &{&1.x, &1.y}) == active

      for item <- active, player <- living do
        assert Map.take(item, [:x, :y]) in level.layout.pickups
        assert Geometry.distance(item, player) >= 300

        refute Geometry.distance(item, player) <= 700 and
                 Rules.sees?(player, item, level.walls)
      end
    end
  end

  test "a spot close to a player stays empty even behind a wall" do
    level = Level.fresh()
    fighter = start(%{}).players.a

    pairs =
      for spot <- level.layout.pickups,
          at <- level.layout.spawns,
          Geometry.distance(spot, at) < 300,
          not Rules.sees?(at, spot, level.walls),
          do: {spot, %{a: Map.merge(fighter, at)}}

    assert pairs != []

    for {spot, players} <- pairs do
      assert stocked(Pickups.fresh([spot], players), players, level, 1..300).active == []
    end
  end

  test "weapons on their way are cancelled when deaths leave enough out" do
    level = Level.fresh()
    fighter = start(%{}).players.a

    players =
      for {at, id} <- Enum.with_index(Enum.take(level.layout.spawns, 6)),
          into: %{},
          do: {id, Map.merge(fighter, at)}

    pool = stocked(Pickups.fresh(level.layout.pickups, players), players, level, 1..1)
    assert length(pool.active) == 5
    short = stocked(%{pool | active: Enum.take(pool.active, 3)}, players, level, 2..2)
    pair = Map.new(players, fn {id, p} -> {id, %{p | alive: id < 2}} end)
    assert length(stocked(short, players, level, 3..200).active) == 5
    assert length(stocked(short, pair, level, 3..200).active) == 3
  end

  test "every round stocks weapons without telling clients when they leave" do
    state = start(%{map: "twilight_tower"})
    opening = %{state | phase: :playing, loading: [], resume_at: nil}
    {:continue, reset} = Arena.tick(%{state | phase: :round_over, resume_at: state.tick})
    later = %{reset | phase: :playing, resume_at: nil}

    for round <- [opening, later] do
      {:continue, next} = Arena.tick(round)
      pickups = Arena.frame(next).pickups
      assert length(pickups) == 3
      for item <- pickups, do: assert(Enum.sort(Map.keys(item)) == [:kind, :x, :y])
    end

    kinds = fn state ->
      for _ <- 1..60, item <- Arena.frame(elem(Arena.tick(state), 1)).pickups, do: item.kind
    end

    refute :shotgun in kinds.(opening)
    assert :shotgun in kinds.(put_in(opening.pings.clock, 450))
  end

  test "a taken weapon is replaced after a few seconds, and an ignored one leaves once unseen" do
    level = Level.fresh()
    a = %{start(%{}).players.a | ammo: 0} |> Map.merge(hd(level.layout.spawns))
    players = %{a: a}
    pool = stocked(Pickups.fresh(level.layout.pickups, players), players, level, 1..1)

    item = hd(pool.active)
    pool = %{pool | active: [%{item | kind: :pistol} | tl(pool.active)]}

    {taken, %{a: %{ammo: 12}}} =
      Pickups.step(pool, %{a: Map.merge(a, Map.take(item, [:x, :y]))}, level, :opening, 2)

    assert length(taken.active) == 2
    assert length(stocked(taken, players, level, 3..91).active) == 2
    refilled = stocked(taken, players, level, 3..190)
    assert length(refilled.active) == 3
    refute Map.take(item, [:x, :y]) in Enum.map(refilled.active, &Map.take(&1, [:x, :y]))

    [watched | _] = pool.active

    beside = %{
      a: Map.merge(a, %{x: watched.x + 40, y: watched.y, weapon: :pistol, ammo: 5, grenades: 1})
    }

    assert watched in stocked(pool, beside, level, 2..700).active
    refute watched in stocked(pool, players, level, 2..602).active
  end

  test "one medkit appears only while someone alive is hurt" do
    level = Level.fresh()
    [first, second | _] = level.layout.spawns
    fighter = start(%{}).players.a
    healthy = %{a: Map.merge(fighter, first), b: Map.merge(fighter, second)}
    medkits = fn pool -> Enum.count(pool.active, &(&1.kind == :medkit)) end
    pool = stocked(Pickups.fresh(level.layout.pickups, healthy), healthy, level, 1..300)
    assert medkits.(pool) == 0

    hurt = put_in(healthy.b.health, 66)
    assert medkits.(stocked(pool, hurt, level, 301..490)) == 1
    assert medkits.(stocked(pool, put_in(hurt.b.alive, false), level, 301..490)) == 0

    waiting = stocked(pool, hurt, level, 301..303)
    assert medkits.(stocked(waiting, healthy, level, 304..490)) == 0
  end

  test "shotguns join the mix after the first death or 15 seconds, and infinite magazines leave out bats" do
    level = Level.fresh()
    players = %{a: Map.merge(start(%{}).players.a, hd(level.layout.spawns))}

    kinds = fn stage, magazines ->
      pool = Pickups.fresh(level.layout.pickups, players, magazines)

      for _ <- 1..60,
          item <- stocked(pool, players, level, stage, 1..1).active,
          into: MapSet.new(),
          do: item.kind
    end

    assert kinds.(:opening, 1) == MapSet.new([:pistol, :bat, :grenade])
    assert kinds.(:opening, :infinite) == MapSet.new([:pistol, :grenade])
    assert kinds.(:middle, 1) == MapSet.new([:pistol, :bat, :grenade, :shotgun])
    assert kinds.(:middle, :infinite) == MapSet.new([:pistol, :grenade, :shotgun])
    assert kinds.(:late, 1) == MapSet.new([:pistol, :bat, :grenade, :shotgun])
    assert kinds.(:late, :infinite) == MapSet.new([:pistol, :grenade, :shotgun])

    both = game({10, 3}, {14, 3}).players
    fallen = put_in(both.b.alive, false)
    opening = %{Pings.fresh() | clock: 449, total: 2}
    assert Pings.stage(opening, both) == :opening
    assert Pings.stage(opening, fallen) == :middle
    assert Pings.stage(%{opening | clock: 450}, both) == :middle
    assert Pings.stage(%{opening | since: 449}, both) == :late
  end

  test "a hunter collects a nearby grenade and can spend it when firing is enabled" do
    state = game({20, 11}, {10, 11})
    state = put_in(state.players.b.grenades, 0)
    state = %{state | bots: %{b: Bots.hunter()}, pickups: pickup(:grenade, Level.centre({8, 11}))}
    state = Enum.reduce(1..10, state, fn _, state -> elem(Arena.tick(state), 1) end)
    assert state.players.b.grenades == 1
    assert Arena.frame(state).pickups == []

    state = put_in(state.settings.bots_fire, true)
    state = put_in(state.players.a.x, state.players.b.x + 360)
    {:continue, state} = Arena.tick(%{state | tick: 16})
    assert [%{shooter: :b}] = state.grenades
    assert state.players.b.grenades == 0
  end

  test "bots need time to escape a grenade and can die before reacting" do
    state = game({10, 11}, {20, 11})
    state = %{state | bots: %{b: Bots.hunter()}}

    outcomes =
      for seed <- 1..10 do
        :rand.seed(:exsss, {1, 2, seed})

        ticks =
          Stream.iterate(toss(state, {0, 0}), fn s -> elem(Arena.tick(s), 1) end) |> Enum.take(34)

        assert Enum.at(ticks, 10).players.b.x <= state.players.b.x
        blast = Enum.find(ticks, &(&1.blasts != []))
        blast.players.b.alive
      end

    assert Enum.sort(Enum.uniq(outcomes)) == [false, true]
  end

  test "bots react to each other, miss shots and can kill each other" do
    :rand.seed(:exsss, {1, 2, 3})
    state = game({10, 11}, {18, 11}, %{bots_fire: true})
    state = put_in(state.players[:c], %{state.players.a | x: 1695})
    state = %{state | bots: %{a: Bots.hunter(), b: Bots.hunter()}}
    ticks = Stream.iterate(state, fn state -> elem(Arena.tick(state), 1) end) |> Enum.take(120)

    assert Enum.all?(Enum.take(ticks, 10), &(&1.shots == []))

    for id <- [:a, :b] do
      fired = Enum.filter(ticks, fn tick -> Enum.any?(tick.shots, &(&1.shooter == id)) end)
      for [a, b] <- Enum.chunk_every(fired, 2, 1, :discard), do: assert(b.tick - a.tick >= 6)
    end

    shots = Enum.flat_map(ticks, & &1.shots)
    assert Enum.any?(shots, &is_nil(&1.hit))
    assert Enum.any?(shots, &(&1.lethal and &1.hit in [:a, :b]))
  end

  test "bots back away from a close opponent and stop firing when sight is lost" do
    state = game({10, 11}, {14, 11}, %{bots_fire: true})
    state = %{state | bots: %{b: Bots.hunter()}}
    {%{b: [%{move: {0, 0}, fire: false}]}, bots} = Bots.inputs(state)
    {%{b: [%{move: {0, 0}, fire: false}]}, _} = Bots.inputs(%{state | bots: bots, tick: 8})

    state = %{state | bots: bots, tick: 16}
    {%{b: [%{move: {x, _}, fire: true}]}, _} = Bots.inputs(state)
    assert x > 0

    wall = %{
      x: 375,
      y: 345,
      w: 20,
      h: 200,
      c: 1,
      s: 0,
      blocks_view: true,
      material: "concrete",
      hits: nil
    }

    hidden = put_in(state.level.walls, [{wall, 0}])
    {%{b: [%{fire: false}]}, _} = Bots.inputs(hidden)
    {%{b: [%{fire: false}]}, _} = Bots.inputs(put_in(state.players.a.x, 1500))

    blocked = put_in(hidden.settings.fog, false)
    blocked = put_in(blocked.players[:c], %{state.players.a | x: 675})

    first =
      Stream.iterate(blocked, fn s -> elem(Arena.tick(s), 1) end)
      |> Stream.take(17)
      |> Enum.find(&(&1.shots != []))

    assert %{shots: [%{shooter: :b, x1: from, x2: to}]} = first
    assert to > from
  end

  test "a bot rounds the Twilight Tower counter before opening fire" do
    state = game({54, 42}, {46, 42}, %{bots_fire: true})
    state = put_in(state.players.a.x, 1645)
    state = %{state | bots: %{b: Bots.hunter()}}
    assert Rules.sees?(state.players.b, state.players.a, state.level.walls)

    first =
      Stream.iterate(state, fn s -> elem(Arena.tick(s), 1) end)
      |> Stream.take(120)
      |> Enum.find(&(&1.shots != []))

    assert first
    assert first.players.b.x > 1575
    assert Rules.clear?(first.players.b, first.players.a, first.level.walls, :fire)
  end

  test "a bot with spare magazines moves behind a corner to reload and keeps its gun" do
    state = game({10, 11}, {18, 11}, %{bots_fire: true, magazines: :infinite})

    wall = %{
      x: 480,
      y: 430,
      w: 20,
      h: 100,
      c: 1,
      s: 0,
      blocks_view: true,
      material: "concrete",
      hits: nil
    }

    state = put_in(state.level.walls, [{wall, 0}])
    state = update_in(state.players.b, &%{&1 | ammo: 0, reloading: 30})
    state = %{state | bots: %{b: Bots.hunter()}}
    assert Rules.sees?(state.players.a, state.players.b, state.level.walls)

    result = Enum.reduce(1..27, state, fn _, state -> elem(Arena.tick(state), 1) end)
    refute Rules.sees?(result.players.a, result.players.b, result.level.walls)
    assert result.players.b.weapon == :pistol
  end

  test "a bot out of bullets throws its gun, closes in and finishes the fight with fists" do
    state = game({10, 11}, {15, 11}, %{bots_fire: true})
    state = put_in(state.level.walls, [])
    state = update_in(state.players.b, &%{&1 | ammo: 0, grenades: 0})
    state = %{state | bots: %{b: Bots.hunter()}}

    result =
      Enum.reduce_while(1..600, state, fn _, state ->
        {:continue, next} = Arena.tick(state)
        if next.players.a.alive, do: {:cont, next}, else: {:halt, next}
      end)

    assert %{alive: false, death: :melee} = result.players.a
    assert %{weapon: :fists, kills: 1} = result.players.b
  end

  test "a throw bounces off glass, rests, then breaks cover and credits the round winner" do
    state = game({1, 3}, {8, 5}) |> toss({0, 0})
    ticks = Stream.iterate(state, fn state -> elem(Arena.tick(state), 1) end)
    flight = ticks |> Stream.take(60) |> Enum.take_while(&(&1.grenades != []))

    assert Enum.any?(flight, fn %{grenades: [g]} -> g.bounced and g.vx < 0 and g.x < 372 end)
    assert %{grenades: [%{vx: 0, vy: 0, x: x}], level: %{broken: []}} = List.last(flight)

    {:continue, state} = Arena.tick(List.last(flight))
    assert %{blasts: [%{x: ^x, hits: [%{hit: :b, lethal: true}]}], shots: []} = Arena.frame(state)
    roster = %{host_id: :a}
    assert %{phase: :impact, result: nil} = Arena.view(state, :a, roster)

    state = finish_impact(state)
    assert %{phase: :round_over, winner: :a, blasts: []} = Arena.frame(state)
    assert Enum.any?(Arena.frame(state).players, &match?(%{id: :b, death: :blast}, &1))
    result = Arena.view(state, :a, roster).result
    assert %{id: :a, kills: 1, marks: [2000], elapsed: 0} = result
    assert ^result = Arena.view(state, :b, roster).result

    materials =
      for [id, _] <- state.level.broken, do: Enum.at(state.level.layout.pieces, id).material

    assert "aquarium" in materials
    assert "plant" in materials
    assert "desk" in materials

    {:continue, reset} = Arena.tick(%{state | tick: state.resume_at - 1})
    assert reset.players.a.grenades == 0
    assert Enum.all?(Arena.frame(reset).players, &is_nil(&1.death))
    assert %{grenades: [], blasts: [], broken: []} = Arena.frame(reset)
  end

  test "damage drops gently outside the lethal zone and steeply near the edge" do
    players =
      for x <- [78.9, 79, 100, 112, 140, 144.9, 145],
          into: %{},
          do: {x, %{alive: true, x: x, y: 0}}

    {hits, []} = Grenades.explode(%{shooter: :a, x: 0, y: 0}, players, [])

    assert Map.new(hits, &{&1.hit, &1.damage}) ==
             %{78.9 => 100, 79 => 99, 100 => 89, 112 => 75, 140 => 15, 144.9 => 1}
  end

  test "self damage grants no kill and solid walls shield players and props" do
    state = game({21, 25}, {21, 29})
    g = %{shooter: :a, x: 645, y: 765, vx: 0, vy: 0, fuse: 1}
    {:continue, state} = Arena.tick(%{state | grenades: [g]})

    assert %{alive: false, kills: 0} = state.players.a
    assert %{health: 100, kills: 0} = state.players.b

    refute Enum.any?(state.level.broken, fn [id, _] ->
             Enum.at(state.level.layout.pieces, id).y > 810
           end)
  end

  test "a solo self-elimination resets the round even with multiple passive bots left" do
    for bots <- [0, 2] do
      roster = %{
        players: %{a: %{name: "a", avatar: %{"head" => 0}, connected: true}},
        player_order: [:a]
      }

      {:ok, %{state: state}} = Arena.start(Arena.new(), %{bots: bots}, %{roster: roster})
      {:continue, state} = state |> Arena.input(:a, :ready) |> Arena.tick()
      {:continue, state} = Arena.tick(%{state | tick: state.resume_at - 1})
      g = %{shooter: :a, x: state.players.a.x, y: state.players.a.y, vx: 0, vy: 0, fuse: 1}
      {:continue, state} = Arena.tick(%{state | grenades: [g]})
      assert %{phase: :round_over, winner: nil, wins: %{}} = state
      {:continue, reset} = Arena.tick(%{state | tick: state.resume_at - 1})
      assert %{alive: true, grenades: 0} = reset.players.a
    end
  end

  test "both players see the same round winner and only this round's kills" do
    roster = %{host_id: :a}
    state = game({10, 3}, {14, 3}) |> fire() |> fire() |> fire()
    assert %{phase: :impact, result: nil} = Arena.view(state, :a, roster)
    late = toss(state, {1, 0})
    assert %{cooldown: 5} = state.players.a
    assert late.players.a == %{state.players.a | seq: state.tick + 1, cooldown: 4}
    assert late.grenades == []
    {:continue, before_reveal} = Arena.tick(%{late | tick: state.tick + 16})
    assert is_nil(Arena.view(before_reveal, :b, roster).result)

    {:continue, state} = Arena.tick(before_reveal)
    assert %{winner: :a, phase: :round_over} = Arena.frame(state)
    assert Enum.any?(Arena.frame(state).players, &match?(%{id: :b, death: :shot}, &1))
    result = Arena.view(state, :a, roster).result
    assert %{name: "a", animal: "flamingo", kills: 1, match: false, elapsed: 0} = result
    assert ^result = Arena.view(state, :b, roster).result

    final_tick = %{state | tick: state.resume_at - 1}
    {:continue, clean} = Arena.tick(final_tick)
    next = toss(final_tick, {1, 0})
    assert next.players.a == %{clean.players.a | seq: state.resume_at}
    assert next.inputs == %{}
    assert %{grenades: [], shots: []} = next
    assert is_nil(Arena.view(next, :a, roster).result)
    scores = Arena.view(next, :a, roster).scores
    assert [%{id: :b, alive: true, wins: 0}, %{id: :a, alive: true, wins: 1}] = scores
    assert scores == Arena.view(next, :b, roster).scores

    assert %{phase: :countdown, countdown: 3, winner: nil} = Arena.frame(next)
    {:continue, next} = Arena.tick(%{next | tick: next.tick + 89})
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
    assert {:continue, %{phase: :countdown, round: 2}} = Arena.tick(held)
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

  test "all starts are out of sight of each other, including spare starts" do
    for {_, map} <- Level.options() do
      %{walls: walls, layout: %{spawns: starts}} = Level.fresh(map)

      for a <- starts, b <- starts, a < b do
        refute Rules.sees?(a, b, walls)
      end
    end
  end

  test "every player start and pickup spot has room for the full player radius" do
    for {_, map} <- Level.options() do
      level = %{walls: walls, layout: %{spawns: starts, pickups: pickups}} = Level.fresh(map)
      assert [_ | _] = starts

      for point <- starts ++ pickups do
        assert Rules.clear?(point, point, walls, :movement)
        assert Rules.settle(point, walls) == point
      end

      player = %{start(%{map: map}).players.a | ammo: 0}
      players = Map.new(starts, &{&1, Map.merge(player, &1)})

      for spot <- pickups, kind <- [:grenade, :pistol, :shotgun, :bat] do
        pool = pickup(kind, spot)
        {untouched, ^players} = Pickups.step(pool, players, level, :opening, 1)
        assert untouched.active == pool.active
        at_spot = %{a: Map.merge(player, spot)}
        {_, %{a: equipped}} = Pickups.step(pool, at_spot, level, :opening, 2)

        case kind do
          :grenade -> assert equipped.grenades == 1
          :pistol -> assert %{weapon: :pistol, ammo: 12} = equipped
          :shotgun -> assert %{weapon: :shotgun, ammo: 4} = equipped
          :bat -> assert %{weapon: :bat, ammo: 4} = equipped
        end
      end
    end
  end

  test "bots share the eight player limit even when the map has spare starts" do
    state = start(%{map: "twilight_tower", bots: 7})

    starts = state.level.layout.spawns
    assert length(starts) == 13
    assert Enum.uniq(starts) == starts
    assert map_size(state.bots) == 6
    assert map_size(state.players) == 8
    assert {:error, :arena_full} = Arena.admit_member(state, %{id: :c, name: "c"}, %{})
  end

  test "bots fill only vacant starts and players spawn out of sight each round" do
    state = start(%{bots: 7})
    {:continue, reset} = Arena.tick(%{state | phase: :round_over, resume_at: state.tick})
    starts = state.level.layout.spawns

    assert Map.take(state.players.b, [:x, :y]) == hd(starts)
    assert Map.take(reset.players.b, [:x, :y]) == Enum.at(starts, 1)

    candidate = %{id: :c, name: "c"}
    context = %{roster: %{players: %{c: %{avatar: %{"head" => 1}}}}}
    assert {:error, :arena_full} = Arena.admit_member(reset, candidate, context)
    {:ok, %{state: vacancy}} = Arena.remove_member(reset, :a, %{}, %{})
    {:ok, %{state: joined}} = Arena.admit_member(vacancy, candidate, context)
    assert Map.take(joined.players.c, [:x, :y]) == hd(starts)

    for round <- [state, reset] do
      positions = for {_, player} <- round.players, do: Map.take(player, [:x, :y])

      assert length(Enum.uniq(positions)) == 8
      assert positions -- starts == []
    end
  end

  defp pings(state, ticks) do
    {pings, _} =
      Enum.flat_map_reduce(1..ticks, state, fn tick, state ->
        {:continue, next} = Arena.tick(state)
        {Enum.map(Arena.frame(next).pings, &Map.put(&1, :at, tick)), next}
      end)

    pings
  end

  defp survivors(state, ids) do
    update_in(state.players, &Map.new(&1, fn {id, p} -> {id, %{p | alive: id in ids}} end))
  end

  test "pings wait 90 seconds in a full room and 30 seconds once two of eight are left" do
    full = game({35, 41}, {33, 41}, %{practice: :shotgun, bots: 6})

    overtime = pings(full, 90 * 30 + 240)
    assert Enum.min_by(overtime, & &1.at).at > 90 * 30
    assert MapSet.new(overtime, & &1.player) == MapSet.new(Map.keys(full.players))

    assert pings(survivors(full, [:a, :b, "bot-1"]), 60 * 30) == []

    duel = pings(survivors(full, [:a, :b]), 30 * 30 + 240)
    assert Enum.min_by(duel, & &1.at).at > 30 * 30
    assert MapSet.new(duel, & &1.player) == MapSet.new([:a, :b])
  end

  test "pings start for the last two of eight even if the fallen leave the room" do
    full = game({35, 41}, {33, 41}, %{bots: 6})
    ids = [:a, :b]
    {:continue, duel} = Arena.tick(survivors(full, ids))

    emptied =
      Enum.reduce(Map.keys(full.players) -- ids, duel, fn id, state ->
        {:ok, %{state: state}} = Arena.remove_member(state, id, nil, %{})
        state
      end)

    assert pings(emptied, 30 * 30 + 240) != []
  end

  test "pings stop with the round and wait again in the next one" do
    opening = game({35, 41}, {33, 41})
    {:continue, late} = Arena.tick(put_in(opening.pings.clock, 30 * 30))

    won =
      Enum.reduce(1..240, late, fn _, state ->
        {:continue, won} = Arena.tick(survivors(state, [:a]))
        assert %{phase: :impact, pings: []} = Arena.frame(won)
        {:continue, state} = Arena.tick(state)
        state
      end)
      |> survivors([:a])

    next =
      Stream.iterate(won, &elem(Arena.tick(&1), 1))
      |> Enum.find(&(&1.round == 2 and &1.phase == :playing))

    assert pings(next, 30 * 30) == []
  end

  test "pings close in on a camper on the furthest terrace and come more often" do
    camper = %{x: 1530, y: 78}
    state = game({35, 41}, {33, 41}) |> update_in([:players, :a], &Map.merge(&1, camper))
    pings = for %{player: :a} = ping <- pings(state, 120 * 30), do: ping

    {early, rest} = Enum.split_with(pings, &(&1.at <= 60 * 30))
    late = Enum.filter(rest, &(&1.at > 90 * 30))

    assert Enum.all?(pings, &(Geometry.distance(&1, camper) <= 420))
    assert Enum.all?(late, &(Geometry.distance(&1, camper) <= 60))
    assert Enum.any?(early, &(Geometry.distance(&1, camper) > 60))
    assert length(late) > length(early)
  end

  test "a bot follows a ping to a hidden player from every other start" do
    state = game({35, 41}, {33, 41}, %{bots: 1})
    [spot | starts] = state.level.layout.spawns

    for start <- starts do
      state =
        survivors(state, [:a, "bot-1"])
        |> update_in([:players, :a], &Map.merge(&1, spot))
        |> update_in([:players, "bot-1"], &Map.merge(&1, start))
        |> put_in([:pings, :sent], [Map.put(spot, :player, :a)])

      assert Enum.reduce_while(1..450, state, fn _, state ->
               {:continue, next} = Arena.tick(state)
               if next.bots["bot-1"].target == :a, do: {:halt, :found}, else: {:cont, next}
             end) == :found
    end
  end

  test "a bot passes over closer pings it cannot reach or whose player has died" do
    state = game({35, 41}, {33, 41}, %{bots: 1})
    [spot | starts] = state.level.layout.spawns
    sealed = %{x: 497, y: 1243}

    for start <- starts,
        {closer, living} <- [{sealed, [:a, :b]}, {%{start | x: start.x + 60}, [:b]}] do
      state =
        survivors(state, ["bot-1" | living])
        |> update_in([:players, :a], &Map.merge(&1, %{x: 1530, y: 78}))
        |> update_in([:players, :b], &Map.merge(&1, spot))
        |> update_in([:players, "bot-1"], &Map.merge(&1, start))
        |> put_in([:pings, :sent], [
          Map.put(closer, :player, :a),
          Map.put(spot, :player, :b)
        ])

      {:continue, next} = Arena.tick(state)
      assert %{player: :b} = next.bots["bot-1"].lead
    end
  end

  test "bots roam from every other start regardless of the hidden player's position" do
    for {_, map} <- Level.options(),
        [target | starts] = Level.layout(map).spawns,
        start <- starts do
      state = game(Level.cell_of(target), Level.cell_of(start), %{map: map})
      state = %{state | bots: %{b: Bots.hunter()}}
      :rand.seed(:exsss, {1, 2, 3})
      {%{b: [input]}, _} = Bots.inputs(state)
      refute input.move == {0, 0}, "Hunter stranded at #{inspect(start)}"
      :rand.seed(:exsss, {1, 2, 3})
      assert {%{b: [^input]}, _} = Bots.inputs(put_in(state.players.a.alive, false))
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
