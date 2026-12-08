defmodule Flamingo.GameModes.Chameleon do
  @moduledoc """
  Pure transitions for the camouflage modes: flamingos paint themselves to blend into
  a low-poly island, hide, and are hunted.

  Two variants share the rules:

    * `:diorama` - everyone hides at once, then everyone hunts everyone else on the
      spinning island with a few taps each. Misses cost a tap.
    * `:stalk` - one seeker a round walks the Flamingo Hotel in first person while
      the others, small and blank, float into its nooks and paint themselves to match.
      A wrong tag costs the seeker seconds.

  Each round has a fresh map (an island from `Scene`, or the `Hotel`), then runs
  `:hide`, `:seek` and `:reveal`.
  Paint and movement arrive as draw events and go straight to the players allowed to
  see them; everything else goes out in the room snapshot.
  """

  alias Flamingo.GameModes.Chameleon.{Hotel, Scene}

  @palette ~w(#f472b6 #60a5fa #facc15 #34d399 #c084fc #fb923c #f87171 #2dd4bf)
  @paces %{"quick" => {45, 60}, "standard" => {75, 90}, "relaxed" => {90, 120}}
  @reveal_ms 12_000
  @taps 6
  @tag_range 3.2
  @eye 1.7
  @tap_range 1.6
  @miss_penalty_ms 5_000
  @call_range 14.0
  @call_cooldown_ms 10_000
  @bot_step_ms 300
  @bot_search_ms 2_000
  @bot_speed 4.5
  @max_bots 5
  @poses ~w(stand perch tuck)
  @covered_faces %{diorama: 450, stalk: 14_000}

  def max_bots, do: @max_bots
  def paces, do: Map.keys(@paces)

  def new do
    %{
      variant: :diorama,
      phase: :lobby,
      participants: %{},
      players: %{},
      host_id: nil,
      rounds: 4,
      round: 0,
      hide_ms: 75_000,
      seek_ms: 90_000,
      seekers: [],
      seeker_id: nil,
      scene: nil,
      flamingos: %{},
      skins: %{},
      versions: %{},
      taps: %{},
      finds: [],
      scores: %{},
      round_points: %{},
      ends_at: nil,
      seek_started: nil,
      bot_path: [],
      calls: %{},
      rng: nil,
      settings: nil,
      final_result: nil
    }
  end

  @doc "The camouflage modes have no saved lobby record yet."
  def history(_result), do: nil

  def admit_member(state, %{id: id}, context) do
    participation = if state.phase == :lobby, do: :active, else: :spectator

    ok(%{
      state
      | participants: Map.put(state.participants, id, participation),
        host_id: state.host_id || context.roster.host_id
    })
  end

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, context) do
    host_id = if state.host_id == id, do: context.roster.host_id, else: state.host_id

    state = %{
      state
      | participants: Map.delete(state.participants, id),
        flamingos: Map.delete(state.flamingos, id),
        host_id: host_id
    }

    cond do
      state.phase not in [:hide, :seek] -> ok(state)
      humans(state) == [] -> finish(state)
      state.variant == :stalk and id == state.seeker_id -> reveal(state, context)
      true -> maybe_end_seek(state, context)
    end
  end

  def start(%{phase: phase}, _settings, _context) when phase not in [:lobby, :game_ended],
    do: {:error, :game_in_progress}

  def start(_state, settings, context) do
    roster = context.roster
    humans = Enum.filter(roster.player_order, &match?(%{connected: true}, roster.players[&1]))
    variant = Map.get(settings, :variant, :diorama)
    bots = Map.get(settings, :bots, 0)
    rounds = Map.get(settings, :rounds, 4)
    {hide_s, seek_s} = Map.get(@paces, Map.get(settings, :pace, "standard"), @paces["standard"])

    with true <- context.actor_id == roster.host_id || {:error, :not_host},
         true <- variant in [:diorama, :stalk] || {:error, :invalid_variant},
         true <- (is_integer(bots) and bots in 0..@max_bots) || {:error, :invalid_bots},
         true <- length(humans) + bots >= 2 || {:error, :not_enough_players},
         true <- rounds in 1..5 || {:error, :invalid_round_count} do
      rng =
        :rand.seed_s(
          :exsss,
          Map.get_lazy(settings, :seed, fn -> :rand.uniform(1_000_000_000) end)
        )

      bot_ids = for n <- 1..bots//1, do: "bot-#{n}"
      {order, rng} = shuffle(humans, rng)

      seekers = if length(humans) == 1 and bots > 0, do: order ++ [hd(bot_ids)], else: order

      players =
        (humans ++ bot_ids)
        |> Enum.with_index()
        |> Map.new(fn {id, i} ->
          player = roster.players[id] || %{name: bot_name(id), avatar: nil}

          {id,
           %{
             id: id,
             name: player.name,
             avatar: Map.get(player, :avatar),
             bot: String.starts_with?(id, "bot-"),
             color: Enum.at(@palette, rem(i, length(@palette)))
           }}
        end)

      state = %{
        new()
        | variant: variant,
          participants:
            Map.new(roster.player_order, &{&1, if(&1 in humans, do: :active, else: :spectator)})
            |> Map.merge(Map.new(bot_ids, &{&1, :active})),
          players: players,
          host_id: roster.host_id,
          rounds: if(variant == :stalk, do: length(seekers), else: rounds),
          hide_ms: hide_s * 1000,
          seek_ms: seek_s * 1000,
          seekers: seekers,
          scores: Map.new(Map.keys(players), &{&1, 0}),
          skins: Map.new(Map.keys(players), &{&1, blank_skin()}),
          versions: Map.new(Map.keys(players), &{&1, 0}),
          rng: rng,
          settings: Map.delete(settings, :seed)
      }

      begin_round(state, context)
    end
  end

  def command(%{phase: :game_ended} = state, actor, :rematch, context),
    do: start(state, state.settings, %{context | actor_id: actor})

  def command(state, actor, {:draw, %{kind: :move} = move}, context) do
    flamingo = state.flamingos[actor]

    [x, y, z] = move.pos
    map = map(state)

    if flamingo && can_move?(state, actor) && move.pose in @poses &&
         map.walkable?(state.scene, x, z) && floats?(state, y) do
      moved =
        Map.merge(flamingo, %{
          pos: Enum.map(move.pos, &Float.round(&1 * 1.0, 2)),
          yaw: Float.round(move.yaw * 1.0, 2),
          pitch: Float.round(move.pitch * 1.0, 2),
          shadow: move.shadow,
          pose: move.pose,
          moved_at: if(move.moving, do: context.now, else: flamingo.moved_at)
        })

      state = put_in(state.flamingos[actor], moved)

      delta =
        moved
        |> Map.take([:id, :pos, :yaw, :pitch, :shadow, :pose])
        |> Map.merge(%{kind: :move, moving: move.moving})

      {:ok, draw_result(state, delta, live_scope(state))}
    else
      :ignored
    end
  end

  def command(state, actor, {:draw, %{kind: :paint, ops: ops, clear: clear}}, _context) do
    if can_paint?(state, actor) do
      skin = if clear, do: blank_skin(), else: state.skins[actor]

      faces =
        Enum.reduce(ops, skin.faces, fn
          {nil, indices}, faces -> Map.drop(faces, indices)
          {color, indices}, faces -> Map.merge(faces, Map.new(indices, &{&1, color}))
        end)

      version = state.versions[actor] + 1

      state = %{
        state
        | skins: Map.put(state.skins, actor, %{skin | faces: faces}),
          versions: Map.put(state.versions, actor, version)
      }

      ops = Enum.map(ops, fn {color, indices} -> [color, indices] end)
      delta = %{kind: :paint, id: actor, ops: ops, clear: clear, version: version}
      {:ok, draw_result(state, delta, live_scope(state))}
    else
      :ignored
    end
  end

  def command(
        %{variant: :stalk, phase: :seek} = state,
        actor,
        {:draw, %{kind: :call, pos: [x, _, z]}},
        context
      )
      when is_number(x) and is_number(z) do
    with %{pos: [hx, _, hz], tagged: nil} <- actor != state.seeker_id && state.flamingos[actor],
         true <- :math.sqrt((x - hx) ** 2 + (z - hz) ** 2) <= @call_range,
         true <- Hotel.walkable?(state.scene, x, z),
         true <- ready_to_call?(state, actor, context) do
      state = %{
        state
        | calls: Map.put(state.calls, actor, context.now),
          bot_path: if(bot?(state, state.seeker_id), do: lure(state, x, z), else: state.bot_path)
      }

      delta = %{
        kind: :call,
        id: actor,
        pos: [Float.round(x * 1.0, 2), 0.0, Float.round(z * 1.0, 2)]
      }

      {:ok, draw_result(state, delta, :all)}
    else
      _ -> :ignored
    end
  end

  def command(_state, _actor, {:draw, _event}, _context), do: :ignored

  def command(%{variant: :diorama, phase: :seek} = state, actor, {:tap, target, point}, context) do
    cond do
      Map.get(state.taps, actor, 0) <= 0 or state.flamingos[actor] == nil ->
        {:error, :no_taps_left}

      tap_hits?(state, actor, target, point) ->
        points = 50 + round(100 * time_left(state, context))

        state =
          %{state | finds: state.finds ++ [%{seeker: actor, hider: target, points: points}]}
          |> add_score(actor, points)

        maybe_end_seek(state, context, {:found, target})

      true ->
        state = update_in(state.taps[actor], &(&1 - 1))
        maybe_end_seek(state, context, :miss)
    end
  end

  def command(
        %{variant: :stalk, phase: :seek, seeker_id: actor} = state,
        actor,
        {:tag, target},
        context
      ) do
    if tag_reaches?(state, actor, target) do
      ms = DateTime.diff(context.now, state.seek_started, :millisecond)
      points = 100 + round(50 * time_left(state, context))

      state =
        state
        |> update_in([:flamingos, target], &Map.put(&1, :tagged, %{by: actor, ms: ms}))
        |> Map.update!(:finds, &(&1 ++ [%{seeker: actor, hider: target, points: points}]))
        |> add_score(actor, points)

      maybe_end_seek(state, context, {:found, target})
    else
      penalise(state, context)
    end
  end

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(%{phase: :hide} = state, :hide, context), do: begin_seek(state, context)
  def timeout(%{phase: :seek} = state, :seek, context), do: reveal(state, context)

  def timeout(%{phase: :reveal} = state, :reveal, context) do
    if state.round < state.rounds, do: begin_round(state, context), else: finish(state)
  end

  def timeout(%{phase: :seek, variant: :stalk} = state, :bot_step, context),
    do: bot_step(state, context)

  def timeout(%{phase: :seek, variant: :diorama} = state, :bot_search, context),
    do: bot_search(state, context)

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster) do
    visible = visible_ids(state, viewer)
    reveal? = state.phase in [:reveal, :game_ended]

    %{
      mode: :chameleon,
      variant: state.variant,
      phase: state.phase,
      viewer_id: viewer,
      participation: Map.get(state.participants, viewer, :spectator),
      role: role(state, viewer),
      players: state.players,
      host_id: state.host_id || roster.host_id,
      online:
        Map.new(state.players, fn {id, p} ->
          {id, p.bot or match?(%{connected: true}, roster.players[id])}
        end),
      round: state.round,
      rounds: state.rounds,
      seeker_id: state.seeker_id,
      scene: state.scene,
      flamingos:
        Enum.map(
          visible,
          &Map.take(state.flamingos[&1], [:id, :pos, :yaw, :pitch, :shadow, :pose, :tagged])
        ),
      skins: Map.new(visible, &{&1, skin_view(state.skins[&1])}),
      versions: Map.take(state.versions, visible),
      taps: Map.get(state.taps, viewer, 0),
      max_taps: @taps,
      finds:
        if(reveal?,
          do: state.finds,
          else: Enum.filter(state.finds, &(&1.seeker == viewer or &1.hider == viewer))
        ),
      found_counts: Enum.frequencies_by(state.finds, & &1.seeker),
      hiders: hiders(state),
      scores: state.scores,
      round_points: if(reveal?, do: state.round_points, else: %{}),
      final_result: state.final_result
    }
  end

  defp begin_round(state, context) do
    {seed, rng} = :rand.uniform_s(1_000_000_000, state.rng)
    map = map(state)
    scene = map.build(seed)
    round = state.round + 1
    seeker = if state.variant == :stalk, do: Enum.at(state.seekers, round - 1)
    actives = actives(state)

    blank = Map.new(state.skins, fn {id, _} -> {id, blank_skin()} end)

    {flamingos, skins, rng} =
      Enum.reduce(actives, {%{}, blank, rng}, fn id, {fs, skins, rng} ->
        cond do
          bot?(state, id) and id != seeker ->
            taken = for {_, %{pos: pos}} <- fs, do: pos
            {spot, rng} = map.hiding_spot(scene, taken, rng)
            f = %{flamingo(id, spot) | pitch: Map.get(spot, :pitch, 0.0)}
            {Map.put(fs, id, f), Map.put(skins, id, %{pattern: spot.pattern, faces: %{}}), rng}

          id == seeker ->
            {Map.put(fs, id, flamingo(id, Hotel.seeker_spot())), skins, rng}

          true ->
            taken = for {_, %{pos: pos}} <- fs, do: pos
            {spot, rng} = map.open_spot(scene, taken, rng)
            {Map.put(fs, id, flamingo(id, %{spot | pose: "stand"})), skins, rng}
        end
      end)

    versions = Map.new(state.versions, fn {id, v} -> {id, v + 1} end)

    state = %{
      state
      | phase: :hide,
        round: round,
        seeker_id: seeker,
        scene: scene,
        flamingos: flamingos,
        skins: skins,
        versions: versions,
        taps: Map.new(actives, &{&1, @taps}),
        finds: [],
        round_points: %{},
        bot_path: [],
        calls: %{},
        seek_started: nil,
        ends_at: DateTime.add(context.now, state.hide_ms, :millisecond),
        rng: rng
    }

    ok(state, [:cancel_hint_timeout, {:schedule_phase_timeout, :hide, state.hide_ms}])
  end

  defp begin_seek(state, context) do
    state = %{
      state
      | phase: :seek,
        seek_started: context.now,
        ends_at: DateTime.add(context.now, state.seek_ms, :millisecond)
    }

    bots =
      cond do
        state.variant == :stalk and bot?(state, state.seeker_id) ->
          [{:schedule_hint_timeout, :bot_step, @bot_step_ms}]

        state.variant == :diorama and Enum.any?(actives(state), &bot?(state, &1)) ->
          [{:schedule_hint_timeout, :bot_search, @bot_search_ms}]

        true ->
          [:cancel_hint_timeout]
      end

    ok(state, [{:schedule_phase_timeout, :seek, state.seek_ms} | bots])
  end

  defp reveal(state, context) do
    seek_ms =
      if state.seek_started,
        do: DateTime.diff(context.now, state.seek_started, :millisecond),
        else: 0

    hider_points =
      for hider <- hiders(state), into: %{} do
        points =
          case state.variant do
            :diorama ->
              finders = for f <- state.finds, f.hider == hider, do: f.seeker
              40 * length((actives(state) -- [hider]) -- finders)

            :stalk ->
              case state.flamingos[hider].tagged do
                %{ms: ms} -> div(ms, 1000) * 2
                nil -> div(seek_ms, 1000) * 2 + 100
              end
          end

        {hider, points}
      end

    finder_points =
      Enum.reduce(state.finds, %{}, fn f, acc ->
        Map.update(acc, f.seeker, f.points, &(&1 + f.points))
      end)

    round_points = Map.merge(finder_points, hider_points, fn _, a, b -> a + b end)
    scores = Map.merge(state.scores, hider_points, fn _, a, b -> a + b end)

    ok(
      %{state | phase: :reveal, scores: scores, round_points: round_points, ends_at: nil},
      [:cancel_hint_timeout, {:schedule_phase_timeout, :reveal, @reveal_ms}]
    )
  end

  defp finish(state) do
    standings =
      state.players
      |> Map.keys()
      |> Enum.sort_by(&{-Map.get(state.scores, &1, 0), state.players[&1].name})

    places = Flamingo.GameHistory.placements(Map.take(state.scores, standings))

    result = %{
      standings: Enum.map(standings, &%{id: &1, score: state.scores[&1], place: places[&1]}),
      winner_id: List.first(standings)
    }

    ok(%{state | phase: :game_ended, final_result: result}, [:cancel_hint_timeout])
  end

  defp maybe_end_seek(state, context, reply \\ :ok) do
    done? =
      case state.variant do
        :diorama ->
          state
          |> actives()
          |> Enum.reject(&bot?(state, &1))
          |> Enum.all?(&done_seeking?(state, &1))

        :stalk ->
          Enum.all?(hiders(state), &state.flamingos[&1].tagged)
      end

    with {:ok, result} <-
           if(done? and state.phase == :seek, do: reveal(state, context), else: ok(state)),
         do: {:ok, %{result | reply: reply}}
  end

  defp done_seeking?(state, id) do
    found = for f <- state.finds, f.seeker == id, do: f.hider
    state.taps[id] <= 0 or Enum.all?(actives(state) -- [id], &(&1 in found))
  end

  defp penalise(state, context) do
    left = DateTime.diff(state.ends_at, context.now, :millisecond) - @miss_penalty_ms

    if left <= 0 do
      with {:ok, result} <- reveal(state, context), do: {:ok, %{result | reply: :miss}}
    else
      state = %{state | ends_at: DateTime.add(context.now, left, :millisecond)}
      {:ok, result} = ok(state, [{:schedule_phase_timeout, :seek, left}])
      {:ok, %{result | reply: :miss}}
    end
  end

  defp bot_step(state, context) do
    seeker = state.flamingos[state.seeker_id]
    [x, _, z] = seeker.pos
    {[[tx, tz] | rest], rng} = bot_path(state, x, z)
    {dx, dz} = {tx - x, tz - z}
    d = :math.sqrt(dx * dx + dz * dz)
    step = min(d, @bot_speed * @bot_step_ms / 1000)
    {nx, nz} = if d > 0, do: {x + dx / d * step, z + dz / d * step}, else: {x, z}

    seeker = %{
      seeker
      | pos: [Float.round(nx, 2), 0.0, Float.round(nz, 2)],
        yaw: if(d > 0, do: Float.round(:math.atan2(dx, dz), 2), else: seeker.yaw),
        moved_at: context.now
    }

    state = %{
      put_in(state.flamingos[state.seeker_id], seeker)
      | bot_path: if(d - step < 0.3, do: rest, else: [[tx, tz] | rest]),
        rng: rng
    }

    {state, spotted} = bot_spot(state, nx, nz, context)

    case maybe_end_seek(state, context) do
      {:ok, %{state: %{phase: :seek}} = result} ->
        timers = [{:schedule_hint_timeout, :bot_step, @bot_step_ms}]
        {:ok, %{result | timers: result.timers ++ timers, reply: spotted}}

      other ->
        other
    end
  end

  defp bot_path(%{bot_path: [_ | _] = path} = state, _x, _z), do: {path, state.rng}

  defp bot_path(state, x, z) do
    {roll, rng} = :rand.uniform_s(state.rng)
    loose = Enum.reject(hiders(state), &state.flamingos[&1].tagged)

    if roll < 0.4 and loose != [] do
      {n, rng} = :rand.uniform_s(length(loose), rng)
      [hx, _, hz] = state.flamingos[Enum.at(loose, n - 1)].pos
      {ox, rng} = :rand.uniform_s(rng)
      {oz, rng} = :rand.uniform_s(rng)
      look = Hotel.within_room(hx, hz, hx + (ox - 0.5) * 5, hz + (oz - 0.5) * 5)
      {Hotel.route(x, z, Hotel.nearest_node(hx, hz)) ++ [look], rng}
    else
      {goal, rng} = Hotel.wander_node(rng)
      {Hotel.route(x, z, goal), rng}
    end
  end

  defp lure(state, x, z) do
    [sx, _, sz] = state.flamingos[state.seeker_id].pos
    Hotel.route(sx, sz, Hotel.nearest_node(x, z)) ++ [[x, z]]
  end

  defp bot_spot(state, x, z, context) do
    Enum.reduce(hiders(state), {state, :ok}, fn id, {state, spotted} ->
      f = state.flamingos[id]
      [hx, hy, hz] = f.pos
      d = :math.sqrt((hx - x) ** 2 + (hy + 0.3 - @eye) ** 2 + (hz - z) ** 2)
      sight = if Hotel.room_of(hx, hz) == Hotel.room_of(x, z), do: max(0.0, 1 - d / 5), else: 0.0
      {roll, rng} = :rand.uniform_s(state.rng)
      state = %{state | rng: rng}

      if f.tagged == nil and roll < notice_chance(state, id, context) * 0.18 * sight do
        ms = DateTime.diff(context.now, state.seek_started, :millisecond)
        points = 100 + round(50 * time_left(state, context))

        state =
          state
          |> update_in([:flamingos, id], &Map.put(&1, :tagged, %{by: state.seeker_id, ms: ms}))
          |> Map.update!(:finds, &(&1 ++ [%{seeker: state.seeker_id, hider: id, points: points}]))
          |> add_score(state.seeker_id, points)

        {state, {:found, id}}
      else
        {state, spotted}
      end
    end)
  end

  defp bot_search(state, context) do
    bots = Enum.filter(actives(state), &bot?(state, &1))
    targets = Enum.reject(actives(state), &bot?(state, &1))

    state =
      for bot <- bots, target <- targets, reduce: state do
        state ->
          found? = Enum.any?(state.finds, &(&1.seeker == bot and &1.hider == target))
          {roll, rng} = :rand.uniform_s(state.rng)
          state = %{state | rng: rng}

          if (not found? and state.flamingos[target]) &&
               roll < notice_chance(state, target, context) * 0.12 do
            points = 50 + round(100 * time_left(state, context))

            %{state | finds: state.finds ++ [%{seeker: bot, hider: target, points: points}]}
            |> add_score(bot, points)
          else
            state
          end
      end

    {:ok, result} = ok(state, [{:schedule_hint_timeout, :bot_search, @bot_search_ms}])
    {:ok, result}
  end

  defp notice_chance(state, id, context) do
    skin = state.skins[id]
    full = @covered_faces[state.variant]
    covered = if skin.pattern, do: 1.0, else: min(1.0, map_size(skin.faces) / full)
    moved_at = state.flamingos[id].moved_at

    moving =
      if moved_at && DateTime.diff(context.now, moved_at, :millisecond) < 2_000,
        do: 1.0,
        else: 0.0

    min(1.0, 0.1 + 0.9 * (1 - covered) + moving)
  end

  defp can_move?(%{variant: :diorama, phase: :hide}, _actor), do: true

  defp can_move?(%{variant: :stalk, phase: :hide} = state, actor),
    do: actor != state.seeker_id

  defp can_move?(%{variant: :stalk, phase: :seek} = state, actor),
    do: state.flamingos[actor].tagged == nil

  defp can_move?(_state, _actor), do: false

  defp can_paint?(%{phase: :hide} = state, actor),
    do: state.flamingos[actor] != nil and actor != state.seeker_id

  defp can_paint?(%{variant: :stalk, phase: :seek} = state, actor),
    do:
      state.flamingos[actor] != nil and actor != state.seeker_id and
        state.flamingos[actor].tagged == nil

  defp can_paint?(_state, _actor), do: false

  defp live_scope(%{variant: :diorama}), do: :actor
  defp live_scope(%{phase: :hide} = state), do: {:players, hiders(state)}
  defp live_scope(_state), do: :all

  defp visible_ids(%{variant: :diorama, phase: :hide} = state, viewer),
    do: if(Map.has_key?(state.flamingos, viewer), do: [viewer], else: [])

  defp visible_ids(%{variant: :stalk, phase: :hide, seeker_id: viewer} = _state, viewer), do: []
  defp visible_ids(state, _viewer), do: Map.keys(state.flamingos)

  defp role(state, viewer) do
    cond do
      not Map.has_key?(state.flamingos, viewer) -> :spectator
      state.variant == :stalk and viewer == state.seeker_id -> :seeker
      state.variant == :stalk -> :hider
      true -> :both
    end
  end

  defp tap_hits?(state, actor, target, [px, py, pz]) do
    case state.flamingos[target] do
      %{pos: [x, y, z]} when target != actor ->
        not Enum.any?(state.finds, &(&1.seeker == actor and &1.hider == target)) and
          :math.sqrt((px - x) ** 2 + (py - y - 0.9) ** 2 + (pz - z) ** 2) < @tap_range

      _ ->
        false
    end
  end

  defp tap_hits?(_state, _actor, _target, _point), do: false

  defp tag_reaches?(state, seeker, target) do
    with %{pos: [x, y, z], tagged: nil} <- target != seeker && state.flamingos[target],
         %{pos: [sx, _, sz]} <- state.flamingos[seeker] do
      :math.sqrt((x - sx) ** 2 + (y + 0.3 - @eye) ** 2 + (z - sz) ** 2) <= @tag_range
    else
      _ -> false
    end
  end

  defp ready_to_call?(state, actor, context) do
    case state.calls[actor] do
      nil -> true
      at -> DateTime.diff(context.now, at, :millisecond) >= @call_cooldown_ms
    end
  end

  defp time_left(state, context) do
    total = DateTime.diff(state.ends_at, state.seek_started, :millisecond)
    left = DateTime.diff(state.ends_at, context.now, :millisecond)
    if total > 0, do: max(0.0, min(1.0, left / total)), else: 0.0
  end

  defp draw_result(state, delta, scope) do
    result = %{state: state, reply: :ok, timers: [], status: :continue, drawing_delta: delta}
    if scope == :all, do: result, else: Map.put(result, :drawing_scope, scope)
  end

  defp flamingo(id, spot),
    do: %{
      id: id,
      pos: spot.pos,
      yaw: spot.yaw,
      pitch: 0.0,
      shadow: true,
      pose: spot.pose,
      moved_at: nil,
      tagged: nil
    }

  defp map(%{variant: :stalk}), do: Hotel
  defp map(_state), do: Scene

  defp floats?(%{variant: :stalk}, y), do: Hotel.height_ok?(y)
  defp floats?(_state, y), do: y == 0

  defp blank_skin, do: %{pattern: nil, faces: %{}}

  defp skin_view(skin), do: %{pattern: skin.pattern, faces: skin.faces}

  defp actives(state),
    do:
      for({id, :active} <- state.participants, Map.has_key?(state.players, id), do: id)
      |> Enum.sort()

  defp hiders(state), do: Enum.sort(Map.keys(state.flamingos) -- [state.seeker_id])

  defp humans(state), do: Enum.reject(actives(state), &bot?(state, &1))

  defp bot?(state, id), do: match?(%{bot: true}, state.players[id])

  defp add_score(state, id, points), do: update_in(state.scores[id], &((&1 || 0) + points))

  defp bot_name(id),
    do:
      Enum.at(
        ~w(Pip Rosa Mango Coral Sunny),
        rem(String.to_integer(String.trim_leading(id, "bot-")) - 1, 5)
      ) <> " (bot)"

  defp shuffle(list, rng) do
    {keyed, rng} =
      Enum.map_reduce(list, rng, fn item, rng ->
        {k, rng} = :rand.uniform_s(rng)
        {{k, item}, rng}
      end)

    {keyed |> Enum.sort() |> Enum.map(&elem(&1, 1)), rng}
  end

  defp ok(state, timers \\ []) do
    status = if state.phase == :game_ended, do: {:finished, state.final_result}, else: :continue
    {:ok, %{state: state, reply: :ok, timers: timers, status: status}}
  end
end
