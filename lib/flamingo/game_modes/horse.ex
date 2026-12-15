defmodule Flamingo.GameModes.Horse do
  alias Flamingo.GameModes.Horse.{Course, Rules}

  @rounds 6
  @silence 30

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
      verdict: nil
    }
  end

  def history(_result), do: nil
  def admit_member(%{phase: :lobby} = state, _member, _context), do: ok(state)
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

  def start(state, _settings, context) do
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
         {:ok, pieces} <- Course.place(state.pieces, card, id, x, y, vertical) do
      put_in(%{state | pieces: pieces}, [:players, id, :status], :ready)
    else
      _ -> state
    end
  end

  def input(%{phase: :run} = state, id, %{seq: _} = input),
    do: %{state | inputs: Map.update(state.inputs, id, [input], &(&1 ++ [input]))}

  def input(state, _, _), do: state

  def tick(state) do
    state = advance(%{state | tick: state.tick + 1, remaining: state.remaining - 1})
    {status(state), state}
  end

  def frame(state) do
    state
    |> Map.take([:phase, :tick, :round, :remaining, :pieces, :cards, :coin, :verdict, :ghost])
    |> Map.merge(%{
      rounds: @rounds,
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
      heard: 0,
      path: []
    }

    player = Map.merge(player, Rules.spawn(map_size(state.players)))

    %{
      state
      | players: Map.put(state.players, id, player),
        player_order: state.player_order ++ [id]
    }
  end

  defp build(state) do
    round = state.round + 1
    cards = Course.box(map_size(state.players), round, state.verdict == :wipeout, state.pieces)

    players =
      state.player_order
      |> Enum.with_index()
      |> Map.new(fn {id, i} ->
        p = state.players[id] |> Map.merge(Rules.spawn(i))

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
    coin =
      Enum.find_value([208, 176, 144, 112, 80, 48, 240, 272, 304], fn y ->
        c = %{x: 468, y: y, w: 24, h: 24}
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
    %{state | phase: :run, remaining: 600, players: players}
  end

  defp advance(%{phase: :run} = state) do
    solids = Course.solids(state.pieces)

    {state, pending} =
      Enum.reduce(state.inputs, {state, %{}}, fn {id, queue}, {state, pending} ->
        {batch, later} = Enum.split(queue, 2)

        state =
          Enum.reduce(batch, state, fn input, state ->
            p = state.players[id]

            if p.status == :running and input.seq > p.seq,
              do: move(state, p, input, solids),
              else: state
          end)

        {state, if(later == [], do: pending, else: Map.put(pending, id, later))}
      end)

    players =
      Map.new(state.players, fn
        {id, %{status: :out} = p} when p.y < 448 and p.heard < state.tick ->
          at = Rules.step(p, :body, solids)
          status = if at.surface == :base and at.x + 24 > 768, do: :clear, else: :out
          {id, %{at | status: status, path: trail(at, state.tick)}}

        {id, %{status: :running} = p} when state.tick - p.heard >= @silence ->
          {id, %{p | status: :gone}}

        {id, %{status: :running} = p} when state.remaining == 0 ->
          {id, %{p | status: :out, cause: :time}}

        entry ->
          entry
      end)

    state = %{state | inputs: pending, players: players}

    if state.remaining > 0 and Enum.any?(players, fn {_, p} -> racing?(p, solids) end),
      do: state,
      else: score(state)
  end

  defp advance(%{phase: :score, remaining: 0} = state), do: build(state)
  defp advance(state), do: state

  defp racing?(%{status: :running}, _), do: true

  defp racing?(%{status: :out, y: y} = p, solids) when y < 448 do
    cond do
      p.vx != 0 ->
        true

      p.surface == :belt ->
        Rules.step(p, :body, solids).x != p.x

      p.grounded ->
        false

      true ->
        Enum.any?(solids, fn s ->
          (s.kind == :belt or (s.kind == :base and s.x > 0)) and
            p.y + 32 <= s.y and p.x < s.x + s.w and p.x + 24 > s.x
        end)
    end
  end

  defp racing?(_, _), do: false

  defp trail(p, tick) do
    if rem(tick, 2) == 0, do: [[p.x + 12, p.y + 16] | p.path], else: p.path
  end

  defp move(state, p, input, solids) do
    at = Rules.step(p, input, solids)
    at = %{at | seq: input.seq, path: trail(at, input.seq), heard: state.tick}

    hit = Course.hit(at, state.pieces, 600 - state.remaining)
    pickup = state.coin != nil and Course.overlap?(%{x: at.x, y: at.y, w: 24, h: 32}, state.coin)
    {state, at} = if pickup, do: {%{state | coin: nil}, %{at | coin: true}}, else: {state, at}

    result =
      cond do
        hit -> %{at | status: :out, cause: hit.kind}
        at.y >= 448 -> %{at | status: :out, cause: :fall}
        at.surface == :base and at.x >= 840 -> %{at | status: :clear}
        true -> at
      end

    state = put_in(state.players[p.id], result)

    if hit && hit.owner != p.id && Map.has_key?(state.players, hit.owner),
      do: update_in(state.players[hit.owner].kills, &(&1 + 1)),
      else: state
  end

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

    players =
      Map.new(state.players, fn {id, p} ->
        gain =
          if p.status == :clear and verdict != :easy do
            2 + p.kills + if(p.coin, do: 1, else: 0) + if(verdict == :solo, do: 1, else: 0)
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

    phase = if state.round == @rounds, do: :ended, else: :score
    %{state | phase: phase, remaining: 150, verdict: verdict, players: players, ghost: ghost}
  end

  defp ok(state, timers \\ []),
    do: {:ok, %{state: state, reply: :ok, timers: timers, status: status(state)}}

  defp status(%{phase: :ended}), do: {:finished, %{}}
  defp status(_state), do: :continue
end
