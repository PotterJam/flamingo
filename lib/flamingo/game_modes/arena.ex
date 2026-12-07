defmodule Flamingo.GameModes.Arena do
  alias Flamingo.GameModes.Arena.{Bots, Level, Rules, Shots, Spawns}

  @max_bots 7
  @respawn_ticks 60

  def max_bots, do: @max_bots

  def new,
    do: %{
      phase: :lobby,
      fog: true,
      players: %{},
      bots: %{},
      inputs: %{},
      tick: 0,
      history: [],
      shots: []
    }

  def history(_result), do: nil

  def admit_member(state, %{id: id}, _context),
    do: ok(add_player(state, id, Spawns.at(map_size(state.players))))

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context),
    do:
      ok(%{state | players: Map.delete(state.players, id), inputs: Map.delete(state.inputs, id)})

  def start(state, settings, _context) do
    bots = Map.get(settings, :bots, 0)

    if bots in 0..@max_bots do
      hunters = for n <- 1..bots//1, do: {"bot-#{n}", Bots.hunter()}

      sentries =
        for {home, n} <- Enum.with_index(Level.guards(), 1),
            bots > 0,
            do: {"sentry-#{n}", Bots.sentry(Spawns.facing(home))}

      state = %{state | bots: Map.new(hunters ++ sentries), fog: Map.get(settings, :fog, true)}

      state =
        Enum.reduce(hunters, state, fn {id, _}, state ->
          add_player(state, id, Spawns.at(map_size(state.players)))
        end)

      state =
        Enum.reduce(sentries, state, fn {id, brain}, state ->
          add_player(state, id, brain.home)
        end)

      ok(%{state | phase: :playing}, [{:start_ticking, Rules.tick_rate()}])
    else
      {:error, :invalid_bots}
    end
  end

  def command(state, actor, :end, context) when actor == context.roster.host_id,
    do: ok(%{state | phase: :ended})

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster),
    do: %{phase: state.phase, viewer_id: viewer, host_id: roster.host_id, fog: state.fog}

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
    shots = Enum.map(fired, &Shots.resolve(&1, state.tick, state.history, players))
    tick = state.tick + 1

    players =
      shots
      |> Enum.filter(& &1.hit)
      |> Enum.reduce(players, fn shot, players ->
        Map.update!(players, shot.hit, &damage(&1, shot, tick))
      end)
      |> Spawns.respawn(tick, Bots.homes(bots))

    %{
      state
      | players: players,
        bots: bots,
        inputs: %{},
        tick: tick,
        shots: shots,
        history: Shots.record(state.history, tick, players)
    }
  end

  def frame(state) do
    %{
      tick: state.tick,
      players:
        Enum.map(state.players, fn {id, p} ->
          %{
            id: id,
            x: p.x,
            y: p.y,
            aim: p.aim,
            seq: p.seq,
            alive: is_nil(p.dead_until),
            health: p.health,
            ammo: p.ammo,
            cooldown: p.cooldown,
            reloading: p.reloading
          }
        end),
      shots: state.shots
    }
  end

  defp add_player(state, id, point) do
    player =
      point
      |> Map.merge(Shots.loaded())
      |> Map.merge(%{seq: 0, health: Rules.max_health(), dead_until: nil})

    %{state | players: Map.put(state.players, id, player)}
  end

  defp damage(%{dead_until: nil} = player, shot, tick) do
    case max(player.health - shot.damage, 0) do
      0 ->
        Map.merge(player, %{health: 0, dead_until: tick + @respawn_ticks}) |> Map.merge(shot.body)

      health ->
        %{player | health: health}
    end
  end

  defp damage(player, _shot, _tick), do: player

  defp apply_input(id, input, {%{dead_until: nil} = player, fired}) do
    player = %{Rules.move(player, input.move) | aim: input.aim, seq: input.seq}
    Shots.trigger(id, player, input, fired)
  end

  defp apply_input(_id, input, {player, fired}), do: {%{player | seq: input.seq}, fired}

  defp ok(state, timers \\ []) do
    status = if state.phase == :ended, do: {:finished, %{}}, else: :continue
    {:ok, %{state: state, reply: :ok, timers: timers, status: status}}
  end
end
