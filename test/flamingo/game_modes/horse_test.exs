defmodule Flamingo.GameModes.HorseTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Horse
  alias Flamingo.GameModes.Horse.{Course, Level, Rules}

  defp draft do
    players = %{a: %{name: "a"}, b: %{name: "b"}}
    context = %{roster: %{players: players, player_order: [:a, :b]}}
    {:ok, %{state: state}} = Horse.start(Horse.new(), %{}, context)
    state
  end

  defp ticks(state, n) do
    Enum.reduce(1..n, state, fn _, state ->
      {:continue, state} = Horse.tick(state)
      state
    end)
  end

  defp until(state, phase) do
    case Horse.tick(state) do
      {_, %{phase: ^phase} = state} -> state
      {:continue, state} -> until(state, phase)
    end
  end

  defp start, do: until(draft(), :run)

  defp run(state, inputs) do
    inputs
    |> Enum.with_index(state.players.a.seq + 1)
    |> Enum.reduce(state, fn {input, seq}, state ->
      {:continue, state} = state |> Horse.input(:a, Map.put(input, :seq, seq)) |> Horse.tick()
      state
    end)
  end

  @idle %{x: 0, jump: false, jump_pressed: false}
  @level Level.get(:station, :small)
  @w @level.width

  test "the last coyote tick allows a jump and a buffered press launches on landing" do
    press = %{@idle | jump: true, jump_pressed: true}
    bases = @level.bases
    ledge = %{Rules.spawn(0, @level) | x: 244}
    off = Enum.reduce(1..3, ledge, fn _, p -> Rules.step(p, %{@idle | x: 1}, bases, @w) end)
    assert Rules.step(off, press, bases, @w).vy < 0
    late = Rules.step(off, @idle, bases, @w)
    assert Rules.step(late, press, bases, @w).vy > 0
    falling = %{ledge | y: 333, grounded: false, vy: 3}

    landed =
      falling
      |> Rules.step(press, bases, @w)
      |> Rules.step(@idle, bases, @w)
      |> Rules.step(@idle, bases, @w)

    assert %{y: 352, grounded: true} = landed
    assert %{vy: -22, y: 330} = Rules.step(landed, @idle, bases, @w)
  end

  test "a wall slide caps the fall and the kick resists held input for three ticks" do
    wall = [%{kind: :beam, x: 384, y: 96, w: 32, h: 192}]
    input = %{@idle | x: 1, jump: true}
    start = %{Rules.spawn(0, @level) | x: 360, y: 180, vy: 16, grounded: false}
    slide = Rules.step(start, input, wall, @w)
    assert slide.vy == 4
    kick = Rules.step(slide, %{input | jump_pressed: true}, wall, @w)
    assert %{vx: -12, vy: -22} = kick
    locked = Enum.reduce(1..3, kick, fn _, p -> Rules.step(p, input, wall, @w) end)
    assert locked.x == 312
    assert Rules.step(locked, input, wall, @w).vx > -12
  end

  test "a lift beside the finish platform carries its rider up instead of through the wall" do
    lift = %{id: 1, kind: :lift, x: 736, y: 416, w: 64, h: 32, owner: :b}
    rider = %{Rules.spawn(0, @level) | x: 756, y: 384, surface: :lift}

    ridden =
      Enum.reduce(1..40, rider, fn t, p ->
        Rules.step(p, @idle, Course.solids(@level, [lift], t, %{}), @w)
      end)

    expected = %{x: 756, y: 416 - Course.lift(40) - 32, grounded: true, surface: :lift}
    assert expected == Map.take(ridden, [:x, :y, :grounded, :surface])
  end

  test "a four pixel ceiling graze clears, five stops the ascent" do
    beam = [%{kind: :beam, x: 384, y: 192, w: 192, h: 32}]
    rising = %{Rules.spawn(0, @level) | x: 364, y: 230, vy: -14, grounded: false}
    hold = %{@idle | jump: true}
    assert %{x: 360, vy: -12} = Rules.step(rising, hold, beam, @w)
    assert %{x: 365, vy: 0} = Rules.step(%{rising | x: 365}, hold, beam, @w)
  end

  test "a pulse only hits in its active window and leaves a near miss alone" do
    gate = %{kind: :pulse, x: 384, y: 288, w: 96, h: 32}
    p = %{Rules.spawn(0, @level) | x: 365, y: 288}
    refute Course.hit(p, [gate], 59)
    assert ^gate = Course.hit(p, [gate], 60)
    refute Course.hit(%{p | x: 364}, [gate], 89)
    refute Course.hit(p, [gate], 90)

    saw = %{kind: :saw, x: 384, y: 288, w: 128, h: 32}
    refute Course.hit(%{p | x: 470}, [saw], 0)
    assert ^saw = Course.hit(%{p | x: 470}, [saw], 24)
    assert ^saw = Course.hit(%{p | x: 470}, [saw], 24 + 48)
  end

  test "a runner is judged at the tick of its own input and the train shoves its body clear" do
    runner = %{x: 416, y: 464, vx: 0, vy: 0, grounded: true, surface: :base}
    state = %{start() | remaining: 424} |> update_in([:players, :a], &Map.merge(&1, runner))

    assert %{status: :running, x: 416} =
             Horse.input(state, :a, Map.put(@idle, :seq, 172))
             |> ticks(1)
             |> get_in([:players, :a])

    hit = Horse.input(state, :a, Map.put(@idle, :seq, 177)) |> ticks(1)
    assert %{status: :out, cause: :train} = hit.players.a

    Enum.reduce(1..40, hit, fn _, state ->
      body = state.players.a
      train = Level.train(state.level, body.seq)
      refute train && Level.overlap?(%{x: body.x, y: body.y, w: 24, h: 32}, train)
      ticks(state, 1)
    end)

    late = %{state | remaining: 417} |> put_in([:players, :a, :x], 258)

    assert %{status: :out, cause: :train} =
             Horse.input(late, :a, Map.put(@idle, :seq, 120))
             |> ticks(1)
             |> get_in([:players, :a])
  end

  test "a plate drops the nearest trapdoor, a tripwire fires its gate late and a lever swings the bridge" do
    plate = %{id: 1, kind: :plate, x: 256, y: 320, w: 64, h: 32}
    near = %{id: 2, kind: :trapdoor, x: 352, y: 320, w: 96, h: 32}
    far = %{id: 3, kind: :pulse, x: 640, y: 320, w: 96, h: 32}
    on = %{Rules.spawn(0, @level) | x: 270, y: 288, grounded: true}
    fired = Course.sense([plate, near, far], %{}, on, 100)
    floor? = fn t -> near in Course.solids(@level, [plate, near, far], t, fired) end
    assert [true, false, false, true] = Enum.map([99, 100, 144, 145], floor?)

    wire = %{id: 4, kind: :tripwire, x: 600, y: 256, w: 32, h: 64}
    fired = Course.sense([wire, far], %{}, %{on | x: 610, grounded: false}, 10)
    in_gate = %{on | x: 660, y: 296}
    assert [nil, ^far, nil] = Enum.map([21, 22, 52], &Course.hit(in_gate, [far], &1, fired))

    canal = Level.get(:canal, :small)
    [bridge] = canal.bridges
    pulled = Level.sense(canal, %{x: 770, y: 354}, 50, %{})
    assert [384, 304, 224, 224] = Enum.map([50, 62, 74, 200], &Level.bridge(bridge, &1, pulled))
    assert ^pulled = Level.sense(canal, %{x: 770, y: 354}, 60, pulled)
  end

  test "a charge clears every part under its blast and needs a target" do
    near = %{kind: :beam, x: 320, y: 128, w: 192, h: 32, owner: :a}
    wall = %{kind: :beam, x: 416, y: 160, w: 32, h: 192, owner: :a}
    far = %{kind: :spikes, x: 512, y: 288, w: 64, h: 32, owner: :b}
    charge = %{slot: 0, kind: :charge, w: 96}
    assert {:ok, [^far]} = Course.place(@level, [near, wall, far], charge, :b, 384, 96, false)
    assert :invalid = Course.place(@level, [far], charge, :b, 384, 96, false)
  end

  test "the first finisher outscores later ones and reaching the winning score ends the match" do
    players = %{a: %{name: "a"}, b: %{name: "b"}, c: %{name: "c"}}
    context = %{roster: %{players: players, player_order: [:a, :b, :c]}}
    {:ok, %{state: state}} = Horse.start(Horse.new(), %{}, context)
    state = until(state, :run)

    state =
      Enum.reduce([:a, :b], state, fn id, state ->
        update_in(state.players[id], &%{&1 | x: 916, y: 256})
      end)

    right = Map.merge(@idle, %{seq: 1, x: 1})

    later =
      state
      |> Horse.input(:b, right)
      |> ticks(1)
      |> Horse.input(:a, %{right | seq: 2})
      |> ticks(1)

    later = update_in(later.players.c, &%{&1 | status: :out, cause: :fall, y: 512})

    assert %{phase: :score, players: %{a: %{gain: 2}, b: %{gain: 3}, c: %{gain: 0}}} =
             until(later, :score)

    final = later |> put_in([:players, :a, :score], 10) |> until(:ended)
    assert {{:finished, _}, _} = Horse.tick(final)

    assert %{phase: :ended, final: %{goal: 12, players: [%{id: :a, score: 12}, _, _]}} =
             Horse.view(final, :a, %{host_id: :a})
  end

  test "a held jump rises higher than a tapped one and both land back on the floor" do
    state = start()
    floor = state.players.a.y
    press = %{@idle | jump: true, jump_pressed: true}

    peak = fn hold ->
      inputs =
        [press | List.duplicate(%{press | jump_pressed: false}, hold)] ++
          List.duplicate(@idle, 40)

      {top, landed} =
        Enum.reduce(inputs, {floor, state}, fn input, {top, state} ->
          state = run(state, [input])
          {min(top, state.players.a.y), state}
        end)

      assert %{y: ^floor, vy: 0, grounded: true} = landed.players.a
      floor - top
    end

    assert peak.(20) > peak.(0)
  end

  test "pressing jump in the air does nothing and a platform stops a fall" do
    state = start() |> update_in([:players, :a], &%{&1 | x: 100, y: 224, grounded: false})

    state = run(state, [%{@idle | jump: true, jump_pressed: true}])
    assert state.players.a.vy > 0

    state = run(state, List.duplicate(@idle, 30))
    assert %{y: 352, vy: 0, grounded: true, seq: 31} = state.players.a
  end

  test "every acknowledged input is one step and a burst drains two per tick" do
    state = start()
    inputs = for seq <- 1..3, do: %{seq: seq, x: 1, jump: true, jump_pressed: seq == 1}
    expected = Enum.reduce(inputs, state.players.a, &Rules.step(&2, &1, @level.bases, @w))
    state = Enum.reduce(inputs, state, &Horse.input(&2, :a, &1))

    {:continue, once} = Horse.tick(state)
    assert once.players.a.seq == 2
    {:continue, twice} = Horse.tick(once)
    assert Map.take(expected, [:x, :y, :vx, :vy]) == Map.take(twice.players.a, [:x, :y, :vx, :vy])
    assert twice.players.a.seq == 3
  end

  test "a racer who goes silent leaves the race and cannot hand out points" do
    state = start() |> update_in([:players, :a], &%{&1 | x: 916, y: 256})
    state = run(state, [%{@idle | x: 1}])
    assert %{phase: :run, players: %{a: %{status: :clear}, b: %{status: :running}}} = state

    assert %{phase: :score, verdict: :easy, players: %{a: %{score: 0}, b: %{status: :gone}}} =
             ticks(state, 30)
  end

  test "a flood of inputs keeps only the last second" do
    flooded = Enum.reduce(1..500, start(), &Horse.input(&2, :a, %{seq: &1}))
    assert Enum.map(flooded.inputs[:a], & &1.seq) == Enum.to_list(471..500)
  end

  test "walls stop horizontal movement" do
    state = run(start(), List.duplicate(%{@idle | x: -1}, 30))
    assert state.players.a.x == 0
  end

  test "the first pick owns a single legal placement and the route survives a solo clear" do
    state = draft()
    beam = Enum.find(state.cards, &(&1.kind == :beam))

    danger =
      Enum.find(
        state.cards,
        &(&1.kind in [:pulse, :spikes, :saw, :flamer, :trapdoor, :laser, :crusher])
      )

    state = Horse.input(state, :a, {:pick, 1, beam.slot})
    assert ^state = Horse.input(state, :b, {:pick, 1, beam.slot})
    assert ^state = Horse.input(state, :a, {:pick, 1, danger.slot})
    assert ^state = Horse.input(state, :a, {:place, 1, 384, 288, false})
    state = Horse.input(state, :b, {:pick, 1, danger.slot}) |> ticks(1)
    assert %{phase: :build, cards: []} = state

    for x <- [224, 417, 640] do
      assert ^state = Horse.input(state, :a, {:place, 1, x, 320, false})
    end

    state = Horse.input(state, :a, {:place, 1, 416, 320, false})
    assert ^state = Horse.input(state, :a, {:place, 1, 288, 320, false})
    assert ^state = Horse.input(state, :b, {:place, 1, 416, 320, false})
    state = Horse.input(state, :b, {:place, 1, 384, 64, false}) |> ticks(61)
    assert state.phase == :run
    right = %{@idle | x: 1, jump: true}

    state =
      Enum.reduce_while(1..300, state, fn i, state ->
        state =
          if i <= 90,
            do:
              Horse.input(state, :a, Map.merge(right, %{seq: i, jump_pressed: i in [11, 40, 60]})),
            else: state

        {status, state} = state |> Horse.input(:b, Map.put(right, :seq, i)) |> Horse.tick()
        if state.phase == :score or status != :continue, do: {:halt, state}, else: {:cont, state}
      end)

    assert %{
             phase: :score,
             verdict: :solo,
             players: %{a: %{score: 4, coin: true}, b: %{cause: :train, score: 0}}
           } = state

    pieces = state.pieces
    assert %{phase: :pick, round: 2, pieces: ^pieces, ghost: [_ | _]} = next = ticks(state, 150)
    tool = Enum.find(next.cards, &(&1.kind in [:remove, :charge, :weld]))
    other = Enum.find(next.cards, &(&1 != tool))

    next =
      Horse.input(next, :a, {:pick, 2, tool.slot})
      |> Horse.input(:b, {:pick, 2, other.slot})
      |> ticks(1)
      |> Horse.input(:a, {:place, 2, 384, 64, false})

    left = if tool.kind == :weld, do: [:beam, :beam], else: [:beam]
    assert left == Enum.map(next.pieces, & &1.kind)
  end

  test "the last runner can die mid-jump and still land a solo finish without more inputs" do
    spikes = %{id: 1, kind: :spikes, x: 784, y: 160, w: 64, h: 32, owner: :b}

    state =
      %{start() | pieces: [spikes]}
      |> update_in([:players, :a], &%{&1 | x: 800, y: 172, vx: 12, vy: 0, grounded: false})
      |> update_in([:players, :b], &%{&1 | status: :out, cause: :fall, y: 512})

    state = run(state, [%{@idle | x: 1}])

    assert %{
             phase: :run,
             players: %{
               a: %{status: :out, cause: :spikes, x: 812, vx: 10, vy: -14},
               b: %{kills: 1}
             }
           } = state

    steer = %{seq: 2, x: -1, jump: true, jump_pressed: true}
    state = Horse.input(state, :a, steer) |> ticks(1)
    assert %{x: 822, seq: 2, status: :out} = state.players.a

    assert %{phase: :score, verdict: :solo, players: %{a: %{status: :clear, gain: 3}}} =
             until(state, :score)
  end

  test "bodies ride belts, bounce off springs and lift in vents without buffered jumps" do
    belt = %{kind: :belt, x: 256, y: 320, w: 128, h: 32}
    body = %{Rules.spawn(0, @level) | x: 380, y: 288, surface: :belt, buffer: 3}
    step = fn body, kind -> Rules.step(body, :body, [%{belt | kind: kind}], @w) end
    assert %{x: 385, vx: 5, vy: 3} = step.(body, :belt)
    assert %{vy: -32} = step.(%{body | x: 300, surface: nil}, :spring)
    assert %{vy: -18} = step.(%{body | x: 300, surface: nil}, :vent)
    assert %{vx: 12} = step.(%{body | vx: 12, surface: :ice}, :ice)
    assert %{vx: 0} = step.(%{body | vx: 12, surface: :glue}, :glue)
  end

  test "catwalks hold only from above, rubber bounces, fans push, tubes carry and ladders climb" do
    air = %{Rules.spawn(0, @level) | x: 300, grounded: false, surface: nil}
    hold = %{@idle | jump: true}
    walk = %{kind: :catwalk, x: 256, y: 320, w: 128, h: 32}
    assert %{y: 322, grounded: false} = Rules.step(%{air | y: 330, vy: -10}, hold, [walk], @w)
    assert %{y: 288, grounded: true} = Rules.step(%{air | y: 286, vy: 6}, @idle, [walk], @w)

    pad = %{walk | kind: :rubber}
    assert %{y: 288, vy: -13} = Rules.step(%{air | y: 280, vy: 15}, @idle, [pad], @w)

    assert %{vy: -27} =
             Rules.step(%{air | y: 280, vy: 15}, %{@idle | jump_pressed: true}, [pad], @w)

    right = %{kind: :fan, x: 256, y: 320, w: 32, h: 32, dir: 1}
    left = %{right | x: 512, dir: -1}
    assert %{x: 306} = Rules.step(%{air | y: 300}, @idle, [right], @w)
    assert %{x: 394} = Rules.step(%{air | x: 400, y: 300}, @idle, [left], @w)

    tube = %{kind: :tube, x: 256, y: 192, w: 160, h: 32}
    assert %{x: 428, y: 195, lock: 3} = Rules.step(%{air | x: 260, y: 192}, @idle, [tube], @w)
    plug = %{kind: :beam, x: 416, y: 192, w: 32, h: 32}
    assert %{x: 260, y: 195} = Rules.step(%{air | x: 260, y: 192}, @idle, [tube, plug], @w)
    assert %{x: 320, y: 163} = Rules.step(%{air | x: 320, y: 160}, @idle, [tube], @w)

    ladder = %{kind: :ladder, x: 256, y: 224, w: 32, h: 96}
    assert %{y: 252, vy: -8} = Rules.step(%{air | x: 260, y: 260, vy: 5}, hold, [ladder], @w)
    assert %{y: 268} = Rules.step(%{air | x: 260, y: 260, vy: 5}, @idle, [ladder], @w)
  end

  test "lasers stop at the first part, crushers slam on a beat and a weld turns a trap into a beam" do
    laser = %{id: 1, kind: :laser, x: 256, y: 288, w: 32, h: 32, dir: 1}
    block = %{id: 2, kind: :beam, x: 384, y: 288, w: 32, h: 32}
    at = fn x, t -> Course.hit(%{Rules.spawn(0, @level) | x: x, y: 288}, [laser, block], t) end
    assert [nil, ^laser, nil] = [at.(330, 49), at.(330, 50), at.(430, 50)]

    crusher = %{id: 3, kind: :crusher, x: 256, y: 192, w: 64, h: 32}
    under = %{Rules.spawn(0, @level) | x: 270, y: 256}
    assert [nil, ^crusher, nil] = Enum.map([30, 66, 89], &Course.hit(under, [crusher], &1))

    saw = %{id: 4, kind: :saw, x: 320, y: 192, w: 128, h: 32, owner: :a}
    weld = %{slot: 0, kind: :weld, w: 32}

    assert {:ok, [%{saw | kind: :beam}]} ==
             Course.place(@level, [saw], weld, :b, 352, 192, false)

    assert :invalid = Course.place(@level, [saw], weld, :b, 352, 96, false)

    crate = Course.box(2, 3, false, [saw], @level)
    assert length(crate) == 8
    assert crate |> Enum.frequencies_by(& &1.kind) |> Map.values() |> Enum.max() <= 2
  end

  test "timeouts and unanimous clears award nothing, including bonuses" do
    assert %{phase: :score, verdict: :wipeout, players: %{a: %{cause: :time, score: 0}}} =
             run(start(), List.duplicate(@idle, 600))

    state = start()
    players = Map.new(state.players, fn {id, p} -> {id, %{p | x: 940, y: 256, coin: true}} end)
    state = %{state | players: players}
    state = Enum.reduce([:a, :b], state, &Horse.input(&2, &1, Map.put(@idle, :seq, 1)))

    assert %{verdict: :easy, players: %{a: %{score: 0}, b: %{score: 0}}} = ticks(state, 1)
  end

  test "traps credit a surviving owner and duplicate packets never grant extra steps" do
    state = start()

    state =
      update_in(state.players.a, &%{&1 | x: 916, y: 256})
      |> put_in([:players, :a, :coin], true)
      |> put_in([:players, :b, :x], 192)

    spikes = %{kind: :spikes, owner: :a, x: 192, y: 352, w: 64, h: 32}
    state = %{state | pieces: [spikes]}

    state =
      Enum.reduce(1..5, state, fn _, s ->
        Horse.input(s, :a, Map.merge(@idle, %{seq: 1, x: 1}))
      end)
      |> Horse.input(:b, Map.put(@idle, :seq, 1))

    assert %{players: %{a: %{x: 928, score: 5, kills: 1}, b: %{cause: :spikes}}} =
             until(state, :score)
  end

  test "each level grows with the group and twelve players fit on every size" do
    for id <- Level.ids(), size <- [:small, :medium, :large] do
      level = Level.get(id, size)
      spawns = for i <- 0..11, do: Rules.spawn(i, level)
      assert Enum.all?(spawns, &Rules.step(&1, @idle, level.bases, level.width).grounded)
      assert length(Enum.uniq_by(spawns, & &1.x)) == 12
    end

    for id <- Level.ids() do
      areas = for size <- [:small, :medium, :large], do: Level.get(id, size).build
      assert [_, _, _] = Enum.dedup_by(areas, &(&1.w * &1.h))
      assert Enum.sort_by(areas, &(&1.w * &1.h)) == areas
    end

    sizes =
      for count <- [2, 4, 5, 8, 9, 12] do
        ids = Enum.to_list(1..count)
        players = Map.new(ids, &{&1, %{name: "p#{&1}"}})
        context = %{roster: %{players: players, player_order: ids}}
        {:ok, %{state: state}} = Horse.start(Horse.new(), %{level: :canal}, context)
        state.level.size
      end

    assert [:small, :small, :medium, :medium, :large, :large] = sizes

    ids = Enum.to_list(1..13)
    players = Map.new(ids, &{&1, %{name: "p#{&1}"}})
    context = %{roster: %{players: players, player_order: ids}}
    assert {:error, {:horse_capacity, 12}} = Horse.start(Horse.new(), %{}, context)

    context = put_in(context.roster.player_order, Enum.take(ids, 12))
    {:ok, %{state: state}} = Horse.start(Horse.new(), %{}, context)
    assert length(state.cards) >= 12
    assert {:error, :horse_full} = Horse.admit_member(state, %{id: 13, name: "p13"}, context)
  end
end
