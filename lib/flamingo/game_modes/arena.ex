defmodule Flamingo.GameModes.Arena do
  alias Flamingo.GameModes.Arena.{Bots, Level, Rules, Shots, Spawns}

  @max_bots 7
  @round_over_ticks 90
  @wins_needed 3

  def max_bots, do: @max_bots

  def new,
    do: %{
      phase: :lobby,
      settings: %{fog: true, bots_fire: false},
      round: 1,
      wins: %{},
      winner: nil,
      resume_at: nil,
      players: %{},
      bots: %{},
      inputs: %{},
      tick: 0,
      history: [],
      shots: []
    }

  def history(_result), do: nil

  def admit_member(state, %{id: id}, context) do
    animal = Flamingo.Avatar.animal_label(context.roster.players[id].avatar["head"])
    ok(add_player(state, id, Spawns.at(map_size(state.players)), animal))
  end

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

      state = %{
        state
        | bots: Map.new(hunters ++ sentries),
          settings: Map.merge(state.settings, Map.take(settings, [:fog, :bots_fire]))
      }

      state =
        Enum.reduce(hunters, state, fn {id, _}, state ->
          add_player(state, id, Spawns.at(map_size(state.players)), bot_animal(state))
        end)

      state =
        Enum.reduce(sentries, state, fn {id, brain}, state ->
          add_player(state, id, brain.home, bot_animal(state))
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
    do: %{
      phase: state.phase,
      viewer_id: viewer,
      host_id: roster.host_id,
      fog: state.settings.fog,
      winner:
        if(state.phase == :ended,
          do: get_in(roster.players, [state.winner, :name]) || "A bot"
        )
    }

  def input(state, id, input) when is_map_key(state.players, id),
    do: %{state | inputs: Map.update(state.inputs, id, [input], &[input | &1])}

  def input(state, _id, _input), do: state

  def tick(state) do
    state = state |> simulate() |> advance()
    {status(state), state}
  end

  defp simulate(state) do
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
        Map.update!(players, shot.hit, &damage(&1, shot))
      end)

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
      round: state.round,
      wins: state.wins,
      phase: state.phase,
      winner: state.winner,
      players:
        Enum.map(state.players, fn {id, p} ->
          %{
            id: id,
            animal: p.animal,
            x: p.x,
            y: p.y,
            aim: p.aim,
            seq: p.seq,
            alive: p.alive,
            health: p.health,
            ammo: p.ammo,
            cooldown: p.cooldown,
            reloading: p.reloading
          }
        end),
      shots: state.shots
    }
  end

  defp advance(%{phase: :playing} = state) do
    case for({id, %{alive: true}} <- state.players, do: id) do
      [_, _ | _] ->
        state

      survivors when map_size(state.players) > 1 ->
        winner = List.first(survivors)

        %{
          state
          | phase: :round_over,
            winner: winner,
            resume_at: state.tick + @round_over_ticks,
            wins: if(winner, do: Map.update(state.wins, winner, 1, &(&1 + 1)), else: state.wins)
        }

      _ ->
        state
    end
  end

  defp advance(%{phase: :round_over} = state) when state.tick >= state.resume_at do
    if Map.get(state.wins, state.winner, 0) >= @wins_needed,
      do: %{state | phase: :ended},
      else: next_round(state)
  end

  defp advance(state), do: state

  defp next_round(state) do
    homes = Bots.homes(state.bots)

    players =
      state.players
      |> Enum.with_index(state.round)
      |> Map.new(fn {{id, player}, i} ->
        {id, fresh(Map.get_lazy(homes, id, fn -> Spawns.at(i) end), player.seq, player.animal)}
      end)

    %{
      state
      | phase: :playing,
        round: state.round + 1,
        winner: nil,
        resume_at: nil,
        players: players,
        history: [],
        shots: []
    }
  end

  defp bot_animal(state) do
    animals = Flamingo.Avatar.animals()
    Flamingo.Avatar.animal_label(rem(map_size(state.players), length(animals)))
  end

  defp add_player(state, id, point, animal),
    do: %{state | players: Map.put(state.players, id, fresh(point, 0, animal))}

  defp fresh(point, seq, animal) do
    point
    |> Map.merge(Shots.loaded())
    |> Map.merge(%{seq: seq, health: Rules.max_health(), alive: true, animal: animal})
  end

  defp damage(%{alive: true} = player, shot) do
    case max(player.health - shot.damage, 0) do
      0 ->
        Map.merge(player, %{health: 0, alive: false}) |> Map.merge(shot.body)

      health ->
        %{player | health: health}
    end
  end

  defp damage(player, _shot), do: player

  defp apply_input(id, input, {%{alive: true} = player, fired}) do
    player = %{Rules.move(player, input.move) | aim: input.aim, seq: input.seq}
    Shots.trigger(id, player, input, fired)
  end

  defp apply_input(_id, input, {player, fired}), do: {%{player | seq: input.seq}, fired}

  defp ok(state, timers \\ []),
    do: {:ok, %{state: state, reply: :ok, timers: timers, status: status(state)}}

  defp status(%{phase: :ended}), do: {:finished, %{}}
  defp status(_state), do: :continue
end
