defmodule Flamingo.GameModes.Horse do
  alias Flamingo.GameModes.Horse.{Course, Level, Rules}

  @goal 12
  @silence 30
  @capacity 12
  @rewind 15

  def new do
    %{
      phase: :lobby,
      tick: 0,
      players: %{},
      player_order: [],
      inputs: %{},
      round: 0,
      pieces: [],
      cards: [],
      remaining: 0,
      ghost: [],
      coin: nil,
      verdict: nil,
      level: Level.get(:station, :small),
      fired: %{}
    }
  end

  def history(_result), do: nil
  def admit_member(%{phase: :lobby} = state, _member, _context), do: ok(state)

  def admit_member(state, _member, _context) when map_size(state.players) >= @capacity,
    do: {:error, :horse_full}

  def admit_member(state, member, _context), do: ok(add_player(state, member))
  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context) do
    ok(%{
      state
      | players: Map.delete(state.players, id),
        player_order: List.delete(state.player_order, id),
        inputs: Map.delete(state.inputs, id)
    })
  end

  def start(_state, _settings, context) when length(context.roster.player_order) > @capacity,
    do: {:error, {:horse_capacity, @capacity}}

  def start(state, settings, context) do
    size = Level.size(length(context.roster.player_order))
    state = %{state | level: Level.get(Map.get(settings, :level, :station), size)}

    state =
      Enum.reduce(context.roster.player_order, state, fn id, state ->
        add_player(state, %{id: id, name: context.roster.players[id].name})
      end)

    ok(build(state), [{:start_ticking, Rules.tick_rate()}])
  end

  def command(state, actor, :end, context) when actor == context.roster.host_id,
    do: ok(%{state | phase: :ended})

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}
  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster) do
    %{
      phase: state.phase,
      viewer_id: viewer,
      host_id: roster.host_id,
      level: state.level,
      final: if(state.phase == :ended, do: frame(state))
    }
  end

  def input(state, id, _) when not is_map_key(state.players, id), do: state

  def input(%{phase: :pick, round: round} = state, id, {:pick, round, slot}) do
    with %{card: nil, status: :building} <- state.players[id],
         %{} = card <- Enum.find(state.cards, &(&1.slot == slot)) do
      put_in(%{state | cards: List.delete(state.cards, card)}, [:players, id, :card], card)
    else
      _ -> state
    end
  end

  def input(%{phase: :build, round: round} = state, id, {:place, round, x, y, vertical}) do
    with %{card: %{} = card, status: :building} <- state.players[id],
         {:ok, pieces} <- Course.place(state.level, state.pieces, card, id, x, y, vertical) do
      put_in(%{state | pieces: pieces}, [:players, id, :status], :ready)
    else
      _ -> state
    end
  end

  def input(%{phase: :run} = state, id, %{seq: _} = input),
    do: %{
      state
      | inputs: Map.update(state.inputs, id, [input], &Enum.take(&1 ++ [input], -@silence))
    }

  def input(state, _, _), do: state

  def tick(state) do
    state = advance(%{state | tick: state.tick + 1, remaining: state.remaining - 1})
    {status(state), state}
  end

  def frame(state) do
    state
    |> Map.take([
      :phase,
      :tick,
      :round,
      :remaining,
      :pieces,
      :cards,
      :coin,
      :verdict,
      :ghost,
      :fired
    ])
    |> Map.merge(%{
      goal: @goal,
      players: for(id <- state.player_order, do: Map.drop(state.players[id], [:path, :heard]))
    })
  end

  def tick_report(state, room_id, clients),
    do: "Horse room=#{room_id} clients=#{clients} players=#{map_size(state.players)}"

  defp add_player(state, %{id: id, name: name}) do
    player = %{
      id: id,
      name: name,
      score: 0,
      seq: 0,
      status: :waiting,
      card: nil,
      gain: 0,
      coin: false,
      kills: 0,
      cause: nil,
      finish: nil,
      heard: 0,
      path: []
    }

    player = Map.merge(player, Rules.spawn(map_size(state.players), state.level))

    %{
      state
      | players: Map.put(state.players, id, player),
        player_order: state.player_order ++ [id]
    }
  end

  defp build(state) do
    round = state.round + 1

    cards =
      Course.box(
        map_size(state.players),
        round,
        state.verdict == :wipeout,
        state.pieces,
        state.level
      )

    players =
      state.player_order
      |> Enum.with_index()
      |> Map.new(fn {id, i} ->
        p = state.players[id] |> Map.merge(Rules.spawn(i, state.level))

        {id,
         %{
           p
           | status: :building,
             seq: 0,
             card: nil,
             gain: 0,
             coin: false,
             kills: 0,
             cause: nil,
             finish: nil,
             path: []
         }}
      end)

    %{
      state
      | phase: :pick,
        remaining: 240,
        round: round,
        cards: cards,
        players: players,
        inputs: %{},
        verdict: nil
    }
    |> position_coin()
  end

  defp position_coin(state) do
    spot = state.level.coin

    coin =
      Enum.find_value(spot.ys, fn y ->
        c = %{x: spot.x, y: y, w: 24, h: 24}
        unless Enum.any?(state.pieces, &Course.overlap?(c, &1)), do: c
      end)

    %{state | coin: coin}
  end

  defp advance(%{phase: :pick} = state) do
    picked = for {_, %{card: card}} <- state.players, card != nil, do: card

    if state.remaining == 0 or
         Enum.all?(state.players, fn {_, p} -> p.status != :building or p.card end) do
      :telemetry.execute(
        [:flamingo, :horse, :draft],
        %{
          offered: Enum.frequencies_by(picked ++ state.cards, & &1.kind),
          picked: Enum.frequencies_by(picked, & &1.kind)
        },
        %{round: state.round}
      )

      players =
        Map.new(state.players, fn
          {id, %{status: :building, card: nil} = p} -> {id, %{p | status: :ready}}
          entry -> entry
        end)

      %{state | phase: :build, remaining: 360, players: players, cards: []}
    else
      state
    end
  end

  defp advance(%{phase: :build} = state) do
    if state.remaining == 0 or Enum.all?(state.players, fn {_, p} -> p.status != :building end) do
      players = Map.new(state.players, fn {id, p} -> {id, %{p | status: :running, card: nil}} end)

      position_coin(%{
        state
        | phase: :ready,
          remaining: 60,
          players: players,
          cards: [],
          ghost: []
      })
    else
      state
    end
  end

  defp advance(%{phase: :ready, remaining: 0} = state) do
    players = Map.new(state.players, fn {id, p} -> {id, %{p | heard: state.tick}} end)
    %{state | phase: :run, remaining: state.level.time, players: players, fired: %{}}
  end

  defp advance(%{phase: :run} = state) do
    level = state.level
    t = level.time - state.remaining

    {state, pending} =
      Enum.reduce(state.inputs, {state, %{}}, fn {id, queue}, {state, pending} ->
        {batch, later} = Enum.split(queue, 2)

        state =
          Enum.reduce(batch, state, fn input, state ->
            p = state.players[id]

            if p.status == :running and input.seq > p.seq,
              do: move(state, p, input, t),
              else: state
          end)

        {state, if(later == [], do: pending, else: Map.put(pending, id, later))}
      end)

    solids = Course.solids(level, state.pieces, t, state.fired)

    players =
      Map.new(state.players, fn
        {id, %{status: :out} = p} when p.y < level.pit and p.heard < state.tick ->
          seen = clock(p.seq + 1, t)
          own = Course.solids(level, state.pieces, seen, state.fired)
          at = Level.shove(level, Rules.step(p, :body, own, level.width), seen, state.fired, own)
          at = if finished?(at, level), do: %{at | status: :clear, finish: seen}, else: at
          {id, %{at | seq: p.seq + 1, path: trail(at, state.tick)}}

        {id, %{status: :running} = p} when state.tick - p.heard >= @silence ->
          {id, %{p | status: :gone}}

        {id, %{status: :running} = p} when state.remaining == 0 ->
          {id, %{p | status: :out, cause: :time}}

        entry ->
          entry
      end)

    state = %{state | inputs: pending, players: players}

    if state.remaining > 0 and Enum.any?(players, fn {_, p} -> racing?(p, solids, level, t) end),
      do: state,
      else: score(state)
  end

  defp advance(%{phase: :score, remaining: 0} = state), do: build(state)
  defp advance(state), do: state

  defp racing?(%{status: :running}, _, _, _), do: true

  defp racing?(%{status: :out, y: y} = p, solids, level, t) when y < level.pit do
    train = Level.train(level, t)

    cond do
      p.vx != 0 ->
        true

      train && Course.overlap?(%{x: p.x, y: p.y + 1, w: 24, h: 32}, train) ->
        true

      p.grounded ->
        Rules.step(p, :body, solids, level.width).x != p.x

      p.x < level.finish.x + level.finish.w and p.x + 24 > level.finish.x and
          p.y < level.finish.y + level.finish.h ->
        true

      true ->
        Enum.any?(solids, fn s ->
          s.kind != :ball and p.y + 32 <= s.y and p.x < s.x + s.w and
            p.x + 24 > s.x
        end)
    end
  end

  defp racing?(_, _, _, _), do: false

  defp finished?(p, level), do: Course.overlap?(%{x: p.x, y: p.y, w: 24, h: 32}, level.finish)

  defp trail(p, tick) do
    if rem(tick, 2) == 0, do: [[p.x + 12, p.y + 16] | p.path], else: p.path
  end

  defp move(state, p, input, t) do
    level = state.level
    seen = clock(input.seq, t)
    solids = Course.solids(level, state.pieces, seen, state.fired)
    at = Rules.step(p, input, solids, level.width)
    at = %{at | seq: input.seq, path: trail(at, input.seq), heard: state.tick}
    fired = Level.sense(level, at, t, Course.sense(state.pieces, state.fired, at, t))
    state = %{state | fired: fired}
    hurt = %{x: at.x + 4, y: at.y + 4, w: 16, h: 24}

    hit =
      Course.hit(at, state.pieces, seen, fired, level.bases) ||
        Level.hazard(level, hurt, seen, fired)

    pickup = state.coin != nil and Course.overlap?(%{x: at.x, y: at.y, w: 24, h: 32}, state.coin)
    {state, at} = if pickup, do: {%{state | coin: nil}, %{at | coin: true}}, else: {state, at}

    result =
      cond do
        hit ->
          Level.shove(
            level,
            %{knock(at, hit) | status: :out, cause: hit.kind},
            seen,
            fired,
            solids
          )

        at.y >= level.pit ->
          %{at | status: :out, cause: :fall}

        finished?(at, level) ->
          %{at | status: :clear, finish: seen}

        true ->
          at
      end

    state = put_in(state.players[p.id], result)

    owner = hit && Map.get(hit, :owner)

    if owner && owner != p.id && Map.has_key?(state.players, owner),
      do: update_in(state.players[owner].kills, &(&1 + 1)),
      else: state
  end

  defp knock(p, %{x: x, w: w}),
    do: %{p | vx: if(2 * p.x + 24 < 2 * x + w, do: -10, else: 10), vy: -14, grounded: false}

  defp knock(p, _), do: %{p | vy: min(p.vy, -14), grounded: false}

  defp clock(seq, t), do: seq |> min(t) |> max(t - @rewind)

  defp score(state) do
    racers = Enum.reject(state.player_order, &(state.players[&1].status in [:waiting, :gone]))
    clears = Enum.filter(racers, &(state.players[&1].status == :clear))

    :telemetry.execute(
      [:flamingo, :horse, :race],
      %{
        pieces: Enum.frequencies_by(state.pieces, & &1.kind),
        losses: Enum.frequencies_by(racers -- clears, &state.players[&1].cause),
        racers: length(racers),
        clears: length(clears)
      },
      %{round: state.round}
    )

    verdict =
      cond do
        clears == [] -> :wipeout
        clears == racers -> :easy
        length(clears) == 1 -> :solo
        true -> :split
      end

    first = clears |> Enum.map(&state.players[&1].finish) |> Enum.min(fn -> nil end)

    players =
      Map.new(state.players, fn {id, p} ->
        gain =
          if p.status == :clear and verdict != :easy do
            if(p.finish == first, do: 3, else: 2) + p.kills + if(p.coin, do: 1, else: 0)
          else
            0
          end

        {id, %{p | gain: gain, score: p.score + gain}}
      end)

    ghost =
      case clears do
        [] -> []
        [id | _] -> players[id].path
      end

    phase = if Enum.any?(players, fn {_, p} -> p.score >= @goal end), do: :ended, else: :score
    %{state | phase: phase, remaining: 150, verdict: verdict, players: players, ghost: ghost}
  end

  defp ok(state, timers \\ []),
    do: {:ok, %{state: state, reply: :ok, timers: timers, status: status(state)}}

  defp status(%{phase: :ended}), do: {:finished, %{}}
  defp status(_state), do: :continue
end
