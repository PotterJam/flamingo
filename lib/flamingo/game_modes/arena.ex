defmodule Flamingo.GameModes.Arena do
  alias Flamingo.GameModes.Arena.Bots

  @tick_rate 30
  @width 960
  @height 540
  @radius 14
  @speed 240
  @spawn_ring 180
  @spawns 8
  @max_bots 7
  @reload_inputs 8
  @respawn_ticks 60
  @rewind_ticks 4.5
  @history_ticks 6

  def tick_rate, do: @tick_rate
  def max_bots, do: @max_bots

  def world,
    do: %{
      width: @width,
      height: @height,
      radius: @radius,
      speed: @speed,
      tick_rate: @tick_rate,
      reload: @reload_inputs
    }

  def new,
    do: %{
      phase: :lobby,
      players: %{},
      bots: %{},
      inputs: %{},
      tick: 0,
      history: [],
      shots: []
    }

  def history(_result), do: nil

  def admit_member(state, %{id: id}, _context), do: ok(add_player(state, id))

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context),
    do:
      ok(%{state | players: Map.delete(state.players, id), inputs: Map.delete(state.inputs, id)})

  def start(state, settings, _context) do
    bots = Map.get(settings, :bots, 0)

    if bots in 0..@max_bots do
      ids = for n <- 1..bots//1, do: "bot-#{n}"
      state = %{state | bots: Map.new(ids, &{&1, Bots.new()})}
      state = Enum.reduce(ids, state, &add_player(&2, &1))
      ok(%{state | phase: :playing}, [{:start_ticking, @tick_rate}])
    else
      {:error, :invalid_bots}
    end
  end

  def command(state, actor, :end, context) when actor == context.roster.host_id,
    do: ok(%{state | phase: :ended})

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster),
    do: %{phase: state.phase, viewer_id: viewer, host_id: roster.host_id}

  def input(state, id, input) when is_map_key(state.players, id),
    do: %{state | inputs: Map.update(state.inputs, id, [input], &[input | &1])}

  def input(state, _id, _input), do: state

  def tick(state) do
    {bot_inputs, bots} = Bots.inputs(state)
    inputs = Map.merge(state.inputs, bot_inputs)

    {players, fired} =
      Enum.map_reduce(state.players, [], fn {id, player}, fired ->
        {player, fired} =
          inputs
          |> Map.get(id, [])
          |> Enum.reverse()
          |> Enum.reduce({player, fired}, &apply_input(id, &1, &2))

        {{id, player}, fired}
      end)

    players = Map.new(players)
    shots = Enum.map(fired, &resolve(&1, state, players))
    tick = state.tick + 1

    players =
      shots
      |> Enum.flat_map(&List.wrap(&1.hit))
      |> Enum.reduce(players, fn id, players ->
        put_in(players[id].dead_until, tick + @respawn_ticks)
      end)
      |> respawn(tick)

    %{
      state
      | players: players,
        bots: bots,
        inputs: %{},
        tick: tick,
        shots: shots,
        history: Enum.take([{tick, positions(players)} | state.history], @history_ticks)
    }
  end

  def frame(state) do
    %{
      tick: state.tick,
      players:
        Enum.map(state.players, fn {id, p} ->
          %{id: id, x: p.x, y: p.y, aim: p.aim, seq: p.seq, alive: is_nil(p.dead_until)}
        end),
      shots: state.shots
    }
  end

  defp add_player(state, id) do
    player =
      Map.merge(spawn_point(map_size(state.players)), %{seq: 0, reload: 0, dead_until: nil})

    %{state | players: Map.put(state.players, id, player)}
  end

  defp spawn_point(index) do
    angle = 2 * :math.pi() * rem(index, @spawns) / @spawns

    %{
      x: @width / 2 + @spawn_ring * :math.cos(angle),
      y: @height / 2 + @spawn_ring * :math.sin(angle),
      aim: angle + :math.pi()
    }
  end

  defp respawn(players, tick) do
    alive = for {_, %{dead_until: nil} = p} <- players, do: p

    Map.new(players, fn
      {id, %{dead_until: until} = player} when is_integer(until) and until <= tick ->
        point =
          0..(@spawns - 1)
          |> Enum.map(&spawn_point/1)
          |> Enum.max_by(fn s ->
            Enum.min(Enum.map(alive, &((&1.x - s.x) ** 2 + (&1.y - s.y) ** 2)), fn -> 0 end)
          end)

        {id, Map.merge(player, Map.put(point, :reload, 0)) |> Map.put(:dead_until, nil)}

      entry ->
        entry
    end)
  end

  defp positions(players),
    do: for({id, %{dead_until: nil} = p} <- players, into: %{}, do: {id, %{x: p.x, y: p.y}})

  defp apply_input(id, input, {%{dead_until: nil} = player, fired}) do
    player = %{move(player, input.move) | aim: input.aim, seq: input.seq}
    reload = max(player.reload - 1, 0)

    if input.fire and reload == 0 do
      shot = %{shooter: id, x: player.x, y: player.y, aim: input.aim, view_tick: input.view_tick}
      {%{player | reload: @reload_inputs}, [shot | fired]}
    else
      {%{player | reload: reload}, fired}
    end
  end

  defp apply_input(_id, input, {player, fired}), do: {%{player | seq: input.seq}, fired}

  defp resolve(shot, state, players) do
    at = shot.view_tick |> max(state.tick - @rewind_ticks) |> min(state.tick)
    seen = positions_at(state.history, at)
    dx = :math.cos(shot.aim)
    dy = :math.sin(shot.aim)

    hit =
      for {id, %{dead_until: nil} = p} <- players,
          id != shot.shooter,
          distance = along(shot, dx, dy, Map.get(seen, id, p)),
          do: {id, distance}

    {target, length} = Enum.min_by(hit, &elem(&1, 1), fn -> {nil, edge(shot, dx, dy)} end)

    %{
      shooter: shot.shooter,
      hit: target,
      x1: shot.x,
      y1: shot.y,
      x2: shot.x + dx * length,
      y2: shot.y + dy * length
    }
  end

  defp positions_at(history, at) do
    from = floor(at)
    t = at - from

    case {List.keyfind(history, from, 0), List.keyfind(history, from + 1, 0)} do
      {{_, a}, {_, b}} ->
        Map.new(a, fn {id, p} ->
          q = Map.get(b, id, p)
          {id, %{x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}}
        end)

      {{_, a}, nil} ->
        a

      _ ->
        %{}
    end
  end

  defp along(shot, dx, dy, target) do
    ox = target.x - shot.x
    oy = target.y - shot.y
    t = ox * dx + oy * dy
    if t > 0 and ox * ox + oy * oy - t * t <= @radius * @radius, do: t
  end

  defp edge(shot, dx, dy) do
    [
      dx > 0 && (@width - shot.x) / dx,
      dx < 0 && -shot.x / dx,
      dy > 0 && (@height - shot.y) / dy,
      dy < 0 && -shot.y / dy
    ]
    |> Enum.filter(&is_float/1)
    |> Enum.min()
  end

  defp move(player, {0, 0}), do: player

  defp move(player, {x, y}) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)

    %{
      player
      | x: clamp(player.x + x * step, @radius, @width - @radius),
        y: clamp(player.y + y * step, @radius, @height - @radius)
    }
  end

  defp clamp(value, low, high), do: value |> max(low) |> min(high)

  defp ok(state, timers \\ []) do
    status = if state.phase == :ended, do: {:finished, %{}}, else: :continue
    {:ok, %{state: state, reply: :ok, timers: timers, status: status}}
  end
end
