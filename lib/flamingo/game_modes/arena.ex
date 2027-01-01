defmodule Flamingo.GameModes.Arena do
  alias Flamingo.GameModes.Arena.{
    Bots,
    Grenades,
    Level,
    Pace,
    Pickups,
    Pings,
    Rewind,
    Rules,
    Shots,
    Spawns,
    Strikes,
    Tosses
  }

  import Strikes, only: [is_melee: 1]

  @load_wait_seconds 15
  @impact_ms 600
  @first_mark_ms 2000
  @mark_interval_ms 180
  @hold_ms 5000
  @exit_ms 500
  @wins_needed 3
  @unarmed_inputs 2
  @sparring %{start: {27, 62}, partner: {29, 62}, respawn_ticks: 60}

  def new,
    do: %{
      phase: :lobby,
      loading: [],
      settings: %{fog: true, bots_fire: false, bullets: Rules.pistol().magazine, magazines: 1},
      round: 1,
      wins: %{},
      winner: nil,
      resume_at: nil,
      players: %{},
      player_order: [],
      bots: %{},
      inputs: %{},
      tick: 0,
      level: Level.fresh(),
      pickups: Pickups.fresh([], %{}),
      pings: Pings.fresh(),
      history: [],
      tosses: [],
      grenades: [],
      blasts: [],
      shots: []
    }

  def history(_result), do: nil

  def admit_member(%{phase: :lobby} = state, _member, _context), do: ok(state)

  def admit_member(state, %{id: id, name: name}, context) do
    case Spawns.vacant(state.level.layout, state.players) do
      nil -> {:error, :arena_full}
      point -> ok(add_player(state, id, name, animal(context, id), point))
    end
  end

  def connection_changed(%{phase: :loading} = state, id, :offline, _context),
    do: ok(%{state | loading: List.delete(state.loading, id)})

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context) do
    ok(%{
      state
      | players: Map.delete(state.players, id),
        loading: List.delete(state.loading, id),
        player_order: List.delete(state.player_order, id),
        inputs: Map.delete(state.inputs, id)
    })
  end

  def start(state, settings, context) do
    bots = Map.get(settings, :bots, 0)
    level = Level.fresh(Level.select(settings[:map]))
    order = context.roster.player_order
    capacity = level.layout.capacity
    vacancies = capacity - length(order)

    cond do
      bots not in 0..(capacity - 1) ->
        {:error, :invalid_bots}

      vacancies < 0 ->
        {:error, {:arena_capacity, capacity}}

      true ->
        hunters = for n <- 1..min(bots, vacancies)//1, do: {"bot-#{n}", Bots.hunter()}

        state = %{
          state
          | phase: :loading,
            loading: Enum.filter(order, &context.roster.players[&1].connected),
            resume_at: @load_wait_seconds * Rules.tick_rate(),
            level: level,
            bots: Map.new(hunters),
            settings:
              Map.merge(
                state.settings,
                Map.take(settings, [:fog, :bots_fire, :bullets, :magazines, :practice])
              )
        }

        state =
          Enum.reduce(order, state, fn id, state ->
            add_player(state, id, context.roster.players[id].name, animal(context, id))
          end)

        state =
          Enum.reduce(hunters, state, fn {"bot-" <> number = id, _}, state ->
            add_player(state, id, "Bot " <> number, bot_animal(state))
          end)

        pickups = Pickups.fresh(level.layout.pickups, state.players, state.settings.magazines)
        state = %{state | pickups: pickups}
        ok(practice(state), [{:start_ticking, Rules.tick_rate()}])
    end
  end

  def command(state, actor, :end, context) when actor == context.roster.host_id,
    do: ok(%{state | phase: :ended})

  if Application.compile_env(:flamingo, :dev_routes) do
    def command(%{phase: :playing} = state, actor, :refill, context)
        when actor == context.roster.host_id and
               map_size(state.players) == map_size(state.bots) + 1 do
      ok(put_in(state.players[actor].grenades, 1))
    end

    def command(state, actor, :respawn, context)
        when actor == context.roster.host_id and
               map_size(state.players) == map_size(state.bots) + 1 do
      cond do
        state.players[actor].alive ->
          {:error, :invalid_command}

        state.phase == :ended ->
          ok(next_round(%{state | wins: %{}}), [{:start_ticking, Rules.tick_rate()}])

        match?(%{match: true}, state.winner) ->
          ok(next_round(%{state | wins: %{}}))

        true ->
          ok(next_round(state))
      end
    end
  end

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster),
    do: %{
      phase: state.phase,
      viewer_id: viewer,
      map: state.level.layout.id,
      host_id: roster.host_id,
      fog: state.settings.fog,
      practice: refill(state),
      magazines: state.settings.magazines,
      scores: scores(state),
      result: result(state)
    }

  defp refill(%{settings: %{practice: weapon}}) when weapon in [:shotgun, :bat], do: weapon
  defp refill(_state), do: nil

  defp scores(%{phase: :ended, winner: %{match: true, standings: standings}}), do: standings

  defp scores(state) do
    for id <- state.player_order do
      player = state.players[id]

      %{
        id: id,
        name: player.name,
        animal: player.animal,
        alive: player.alive,
        wins: Map.get(state.wins, id, 0)
      }
    end
  end

  defp result(%{phase: :impact}), do: nil
  defp result(%{phase: :round_over, winner: nil}), do: :draw
  defp result(%{winner: nil}), do: nil

  defp result(state) do
    elapsed = div((state.tick - state.winner.started_at) * 1000, Rules.tick_rate())
    Map.put(state.winner, :elapsed, elapsed)
  end

  def input(state, id, :ready), do: %{state | loading: List.delete(state.loading, id)}

  def input(state, id, input) when is_map_key(state.players, id),
    do: %{state | inputs: Map.update(state.inputs, id, [input], &[input | &1])}

  def input(state, _id, _input), do: state

  def tick(state) do
    state = state |> simulate() |> advance()
    {status(state), state}
  end

  defp simulate(%{phase: phase} = state)
       when phase in [:loading, :countdown, :impact, :round_over] do
    players =
      Enum.reduce(state.inputs, state.players, fn {id, [latest | _]}, players ->
        put_in(players[id].seq, latest.seq)
      end)
      |> Map.new(fn {id, player} ->
        player = Shots.tick(player)
        {id, %{player | stun: max(0, player.stun - 1), dash: max(0, player.dash - 1)}}
      end)

    %{
      state
      | tick: state.tick + 1,
        players: players,
        inputs: %{},
        pickups: %{state.pickups | collected: []},
        shots: [],
        grenades: [],
        blasts: []
    }
  end

  defp simulate(state) do
    {bot_inputs, bots} = Bots.inputs(state)
    inputs = Map.merge(state.inputs, bot_inputs)

    initial = {%{}, {[], state.grenades, state.tosses}, %{}, %{}}
    refill = refill(state)

    {players, {fired, grenades, tosses}, pending, paths} =
      Enum.reduce(state.players, initial, fn {id, player}, {players, actions, pending, paths} ->
        player = player |> Shots.tick() |> Pace.tick()

        batch = Enum.reverse(Map.get(inputs, id, []))

        player =
          if refill && player.alive && player.stun == 0 &&
               Enum.any?(batch, & &1.reload),
             do: player |> Map.merge(armed(refill)) |> Map.merge(Strikes.rested()),
             else: player

        {batch, late} =
          if player.stun == 0 and (is_melee(player.weapon) or Enum.any?(batch, & &1[:toss])),
            do: Enum.split(batch, @unarmed_inputs),
            else: {batch, []}

        {ready, waiting} =
          if player.alive and player.stun == 0 and not Map.has_key?(bots, id) and
               Shots.nearly_ready?(player) do
            Enum.split_while(batch, &(not &1.fire))
          else
            {batch, []}
          end

        waiting = waiting ++ late
        pending = if waiting == [], do: pending, else: Map.put(pending, id, Enum.reverse(waiting))

        {player, actions, path} =
          Enum.reduce(ready, {player, actions, []}, fn input, {before, actions, path} ->
            {after_move, actions} = apply_input(id, input, {before, actions}, state)
            {after_move, actions, [after_move | path]}
          end)

        paths =
          case path do
            [_ | [_ | _] = intermediate] -> Map.put(paths, id, intermediate)
            _ -> paths
          end

        player = %{player | stun: max(0, player.stun - 1)}
        {Map.put(players, id, player), actions, pending, paths}
      end)

    {punches, fired} = Enum.split_with(fired, &is_map_key(&1, :strike))

    {blows, {players, level}} =
      punches
      |> Enum.reverse()
      |> Enum.flat_map_reduce({players, state.level}, fn punch, {players, level} ->
        {hits, pieces} = Strikes.resolve(punch, state.tick, state.history, players, level.walls)
        {hits, players} = Enum.map_reduce(hits, players, &damage(&1, &2, :melee))
        {hits, players} = Strikes.wear(punch, hits, players)
        {hits, {players, Level.damage(level, pieces)}}
      end)

    {shots, impacts} =
      fired
      |> Enum.flat_map(&Shots.resolve(&1, state.tick, state.history, players, level.walls))
      |> Enum.unzip()

    tick = state.tick + 1

    {shots, players} =
      Enum.map_reduce(shots, players, fn {shot, cause}, players ->
        damage(shot, players, cause)
      end)

    bodies = for {id, %{alive: true} = p} <- players, do: {id, state.players[id], p}
    {grenades, bursts} = Grenades.step(grenades, level.walls, bodies)

    {blasts, {players, impacts}} =
      Enum.map_reduce(bursts, {players, impacts}, fn g, {players, impacts} ->
        {hits, pieces} = Grenades.explode(g, players, level.walls)
        {hits, players} = Enum.map_reduce(hits, players, &damage(&1, &2, :blast))
        blast = %{x: g.x, y: g.y, hits: hits, pieces: Enum.uniq(Enum.map(pieces, &elem(&1, 0)))}
        {blast, {players, [pieces | impacts]}}
      end)

    pings =
      if state.settings[:practice] == :fists,
        do: state.pings,
        else: Pings.step(state.pings, players, state.level)

    {pickups, players} =
      Pickups.step(state.pickups, players, level, Pings.stage(pings, players), tick, paths)

    history = Rewind.record(state.history, tick, players)

    {tosses, players, pickups} =
      Tosses.step(tosses, tick, history, level.walls, players, pickups)

    %{
      state
      | players: players,
        pickups: pickups,
        pings: pings,
        bots: bots,
        inputs: pending,
        tick: tick,
        level: Level.damage(level, List.flatten(impacts)),
        tosses: tosses,
        grenades: grenades,
        blasts: blasts,
        shots: blows ++ shots,
        history: history
    }
  end

  def tick_report(state, room_id, clients),
    do:
      "Arena room=#{room_id} map=#{state.level.layout.id} round=#{state.round} " <>
        "clients=#{clients} bots=#{map_size(state.bots)}"

  def frame(state) do
    %{
      tick: state.tick,
      broken: state.level.broken,
      damage: state.level.damage,
      round: state.round,
      wins: state.wins,
      phase: state.phase,
      countdown:
        if(state.phase == :countdown,
          do: ceil((state.resume_at - state.tick) / Rules.tick_rate())
        ),
      winner: state.winner && state.winner.id,
      pickups: Enum.map(state.pickups.active, &Map.delete(&1, :expires)) ++ state.tosses,
      collected: state.pickups.collected,
      pings: if(state.phase == :playing, do: state.pings.sent, else: []),
      grenades: state.grenades,
      blasts: state.blasts,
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
            death: p.death,
            health: p.health,
            stun: Tosses.remaining(p),
            dash: p.dash,
            heading: p.heading,
            strike: p.strike,
            swing: p.swing,
            queued: p.queued,
            grenades: p.grenades,
            weapon: p.weapon,
            ammo: p.ammo,
            cooldown: p.cooldown,
            reloading: p.reloading
          }
        end),
      shots: state.shots
    }
  end

  defp advance(%{phase: :loading} = state)
       when state.loading == [] or state.tick >= state.resume_at,
       do: countdown(%{state | loading: []})

  defp advance(%{phase: :countdown} = state) when state.tick >= state.resume_at,
    do: %{state | phase: :playing, resume_at: nil}

  defp advance(%{phase: :playing, settings: %{practice: :fists}} = state) do
    fallen = Enum.find(state.players, fn {_, player} -> not player.alive end)

    cond do
      fallen == nil -> state
      state.resume_at == nil -> %{state | resume_at: state.tick + @sparring.respawn_ticks}
      state.tick < state.resume_at -> state
      true -> %{respawn(state, fallen) | resume_at: nil}
    end
  end

  defp advance(%{phase: :playing} = state) do
    case for({id, %{alive: true}} <- state.players, do: id) do
      [id] when map_size(state.players) > 1 ->
        state = %{state | wins: Map.update(state.wins, id, 1, &(&1 + 1))}
        winner = winner(state, id)

        %{
          state
          | phase: :impact,
            winner: winner,
            resume_at: winner.started_at + ceil(winner.duration * Rules.tick_rate() / 1000)
        }

      survivors ->
        if survivors == [] or
             (state.grenades == [] and Enum.all?(survivors, &Map.has_key?(state.bots, &1))) do
          %{state | phase: :round_over, resume_at: state.tick + 3 * Rules.tick_rate()}
        else
          state
        end
    end
  end

  defp advance(%{phase: :impact} = state) when state.tick >= state.winner.started_at,
    do: %{state | phase: :round_over}

  defp advance(%{phase: :round_over} = state) when state.tick >= state.resume_at do
    if state.winner && state.winner.match,
      do: %{state | phase: :ended},
      else: next_round(state)
  end

  defp advance(state), do: state

  defp winner(state, id) do
    player = state.players[id]
    marks = for i <- 0..(player.kills - 1)//1, do: @first_mark_ms + i * @mark_interval_ms
    match = state.wins[id] >= @wins_needed

    %{
      id: id,
      round: state.round,
      name: player.name,
      animal: player.animal,
      kills: player.kills,
      match: match,
      standings: if(match, do: Enum.sort_by(scores(state), & &1.wins, :desc)),
      started_at: state.tick + ceil(@impact_ms * Rules.tick_rate() / 1000),
      marks: marks,
      duration: List.last(marks, @first_mark_ms) + @hold_ms + @exit_ms
    }
  end

  defp spawn_players(state) do
    state.player_order
    |> Enum.with_index(state.round)
    |> Map.new(fn {id, i} ->
      player = state.players[id]
      point = Spawns.at(state.level.layout, i)
      {id, fresh(point, player.seq, player.name, player.animal, state.settings.bullets)}
    end)
  end

  defp countdown(state),
    do: %{state | phase: :countdown, resume_at: state.tick + 3 * Rules.tick_rate()}

  defp next_round(state) do
    players = spawn_players(state)

    %{
      state
      | round: state.round + 1,
        winner: nil,
        players: players,
        bots: Map.new(state.bots, fn {id, _} -> {id, Bots.hunter()} end),
        inputs: %{},
        pickups: Pickups.fresh(state.level.layout.pickups, players, state.settings.magazines),
        pings: Pings.fresh(),
        level: Level.fresh(state.level.layout.id),
        history: [],
        tosses: [],
        grenades: [],
        blasts: [],
        shots: []
    }
    |> practice()
    |> countdown()
  end

  defp practice(%{settings: %{practice: :shotgun}, player_order: [host | bots]} = state) do
    points = Enum.map([{33, 41}, {35, 41}, {32, 45}, {27, 40}], &Level.centre/1)
    starts = points ++ Enum.take(state.level.layout.spawns, 4)

    players =
      Enum.zip([host | bots], starts)
      |> Map.new(fn {id, point} -> {id, Map.merge(state.players[id], point)} end)
      |> Map.update!(host, &Map.merge(&1, armed(:shotgun)))

    %{state | players: players}
  end

  defp practice(%{settings: %{practice: :fists}, player_order: [host, bot | _]} = state) do
    starts = %{host => @sparring.start, bot => @sparring.partner}
    aims = %{host => 0, bot => :math.pi()}

    players =
      Map.new(starts, fn {id, cell} ->
        {id,
         state.players[id]
         |> Map.merge(Shots.unarmed())
         |> Map.merge(Level.centre(cell))
         |> Map.merge(%{aim: aims[id], animal: state.players[host].animal})}
      end)

    %{state | players: Map.merge(state.players, players), pickups: Pickups.fresh([], %{})}
  end

  defp practice(%{settings: %{practice: :bat}, player_order: [host | _]} = state),
    do: update_in(state.players[host], &Map.merge(&1, armed(:bat)))

  defp practice(state), do: state

  defp armed(:shotgun), do: %{weapon: :shotgun, ammo: Rules.shotgun().magazine, reloading: 0}
  defp armed(:bat), do: %{weapon: :bat, ammo: Rules.bat().magazine, reloading: 0}

  defp respawn(state, {id, player}) do
    point = Map.take(player, [:x, :y, :aim])
    risen = fresh(point, player.seq, player.name, player.animal, 0)
    put_in(state.players[id], Map.merge(risen, Shots.unarmed()))
  end

  defp bot_animal(state) do
    animals = Flamingo.Avatar.animals()
    Flamingo.Avatar.animal_label(rem(map_size(state.players), length(animals)))
  end

  defp animal(context, id),
    do: Flamingo.Avatar.animal_label(context.roster.players[id].avatar["head"])

  defp add_player(state, id, name, animal, point \\ nil) do
    point = point || Spawns.at(state.level.layout, map_size(state.players))

    %{
      state
      | players:
          Map.put(state.players, id, fresh(point, 0, name, animal, state.settings.bullets)),
        player_order: state.player_order ++ [id]
    }
  end

  defp fresh(point, seq, name, animal, bullets) do
    point
    |> Map.merge(Shots.loaded(bullets))
    |> Map.merge(Pace.rested())
    |> Map.merge(Strikes.rested())
    |> Map.merge(%{
      seq: seq,
      shoves: [],
      stun: 0,
      dash: 0,
      heading: 0,
      grenades: 0,
      health: Rules.max_health(),
      alive: true,
      death: nil,
      name: name,
      animal: animal,
      kills: 0
    })
  end

  defp damage(%{hit: nil} = shot, players, _cause), do: {Map.put(shot, :lethal, false), players}

  defp damage(shot, players, cause) do
    player = players[shot.hit]

    cond do
      not player.alive ->
        {Map.put(shot, :lethal, false), players}

      player.health > shot.damage ->
        injured =
          Map.merge(%{player | health: player.health - shot.damage}, Map.get(shot, :shove, %{}))

        {Map.put(shot, :lethal, false), Map.put(players, shot.hit, injured)}

      true ->
        fallen = Map.merge(%{player | health: 0, alive: false, death: cause}, Strikes.rested())
        players = Map.put(players, shot.hit, Map.merge(fallen, shot.body))

        players =
          if shot.shooter != shot.hit and Map.has_key?(players, shot.shooter),
            do: update_in(players[shot.shooter].kills, &(&1 + 1)),
            else: players

        {Map.put(shot, :lethal, true), players}
    end
  end

  defp apply_input(
         id,
         input,
         {%{alive: true, stun: 0} = before, {fired, grenades, tosses}},
         state
       ) do
    input =
      if Map.get(input, :weapon, before.weapon) == before.weapon,
        do: input,
        else: Map.merge(input, %{fire: false, toss: false})

    player = %{Pace.move(before, input, state.level.walls) | aim: input.aim, seq: input.seq}

    input =
      if Rules.dashing?(player),
        do: Map.merge(input, %{fire: false, throw: false, toss: false}),
        else: input

    if input[:toss] && player.weapon != :fists do
      gun = Tosses.launch(id, player, input.view_tick)
      player = player |> Map.merge(Shots.unarmed()) |> Map.merge(Strikes.rested())
      {player, {fired, grenades, [gun | tosses]}}
    else
      {player, fired} =
        Shots.trigger(
          id,
          player,
          input,
          Strikes.thrown(id, before, player, input) ++ fired,
          state.settings.magazines
        )

      if input[:throw] && player.grenades > 0 do
        grenade = Grenades.launch(id, before, player)
        {%{player | grenades: player.grenades - 1}, {fired, [grenade | grenades], tosses}}
      else
        {player, {fired, grenades, tosses}}
      end
    end
  end

  defp apply_input(_id, input, {player, fired}, _state), do: {%{player | seq: input.seq}, fired}

  defp ok(state, timers \\ []),
    do: {:ok, %{state: state, reply: :ok, timers: timers, status: status(state)}}

  defp status(%{phase: :ended}), do: {:finished, %{}}
  defp status(_state), do: :continue
end
