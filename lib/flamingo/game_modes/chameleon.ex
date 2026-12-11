defmodule Flamingo.GameModes.Chameleon do
  @moduledoc """
  Pure transitions for Hide & Seek: one seeker a round walks the Flamingo Hotel in
  first person while the others, small and blank, float into its nooks and paint
  themselves to match. The seeker tags from range with a paint gun; a miss costs
  seconds.

  Each round builds a fresh `Hotel`, then runs `:hide`, `:seek` and `:reveal`.
  Paint and movement arrive as draw events and go straight to the players allowed to
  see them; everything else goes out in the room snapshot.
  """

  alias Flamingo.GameModes.Chameleon.Hotel

  @palette ~w(#f472b6 #60a5fa #facc15 #34d399 #c084fc #fb923c #f87171 #2dd4bf)
  @paces %{"quick" => {45, 60}, "standard" => {75, 90}, "relaxed" => {90, 120}}
  @reveal_ms 12_000
  @tag_range 25.0
  @eye 1.7
  @miss_penalty_ms 3_000
  @bot_step_ms 300
  @bot_speed 4.5
  @max_bots 5
  @poses ~w(stand perch tuck)
  @blockers ~w(wall desk bar wardrobe fridge counter island stove crate bookshelf)
  @faces 20_784

  def max_bots, do: @max_bots
  def face_count, do: @faces
  def paces, do: Map.keys(@paces)

  def new do
    %{
      phase: :lobby,
      participants: %{},
      players: %{},
      host_id: nil,
      rounds: 0,
      round: 0,
      hide_ms: 75_000,
      seek_ms: 90_000,
      seekers: [],
      seeker_id: nil,
      scene: nil,
      flamingos: %{},
      skins: %{},
      versions: %{},
      finds: [],
      scores: %{},
      round_points: %{},
      ends_at: nil,
      seek_started: nil,
      last_shot: nil,
      bot_path: [],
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
    {played, upcoming} = Enum.split(state.seekers, state.round)
    seekers = played ++ (upcoming -- [id])

    state = %{
      state
      | participants: Map.delete(state.participants, id),
        flamingos: Map.delete(state.flamingos, id),
        seekers: seekers,
        rounds: length(seekers),
        host_id: host_id
    }

    cond do
      state.phase not in [:hide, :seek, :reveal] -> ok(state)
      humans(state) == [] or length(actives(state)) < 2 -> finish(state)
      state.phase == :reveal -> ok(state)
      id == state.seeker_id -> reveal(state)
      true -> maybe_end_seek(state)
    end
  end

  def start(%{phase: phase}, _settings, _context) when phase not in [:lobby, :game_ended],
    do: {:error, :game_in_progress}

  def start(_state, settings, context) do
    roster = context.roster
    humans = Enum.filter(roster.player_order, &match?(%{connected: true}, roster.players[&1]))
    bots = Map.get(settings, :bots, 0)
    {hide_s, seek_s} = Map.get(@paces, Map.get(settings, :pace, "standard"), @paces["standard"])

    with true <- context.actor_id == roster.host_id || {:error, :not_host},
         true <- (is_integer(bots) and bots in 0..@max_bots) || {:error, :invalid_bots},
         true <- length(humans) + bots >= 2 || {:error, :not_enough_players} do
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
        | participants:
            Map.new(roster.player_order, &{&1, if(&1 in humans, do: :active, else: :spectator)})
            |> Map.merge(Map.new(bot_ids, &{&1, :active})),
          players: players,
          host_id: roster.host_id,
          rounds: length(seekers),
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

    [x, _, z] = move.pos

    if flamingo && can_move?(state, actor) && move.pose in @poses &&
         Hotel.walkable?(state.scene, x, z) && valid_move?(state, flamingo, move, context) do
      moved = %{flamingo | pos: move.pos, yaw: move.yaw, pitch: move.pitch, pose: move.pose}
      moved = if moved == flamingo, do: moved, else: %{moved | moved_at: context.now}

      state = put_in(state.flamingos[actor], moved)

      delta =
        moved
        |> Map.take([:id, :pos, :yaw, :pitch, :pose])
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

  def command(_state, _actor, {:draw, _event}, _context), do: :ignored

  def command(
        %{phase: :seek, seeker_id: actor} = state,
        actor,
        {:tag, target, point},
        context
      ) do
    if state.last_shot && DateTime.diff(context.now, state.last_shot, :millisecond) < 400 do
      :ignored
    else
      state = %{state | last_shot: context.now}

      if tag_reaches?(state, actor, target, point) do
        maybe_end_seek(tag(state, target, context), {:found, target})
      else
        penalise(state, context)
      end
    end
  end

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(%{phase: :hide} = state, :hide, context), do: begin_seek(state, context)
  def timeout(%{phase: :seek} = state, :seek, _context), do: reveal(state)

  def timeout(%{phase: :reveal} = state, :reveal, context) do
    {played, upcoming} = Enum.split(state.seekers, state.round)

    remaining =
      Enum.drop_while(
        upcoming,
        &(not bot?(state, &1) and not match?(%{connected: true}, context.roster.players[&1]))
      )

    seekers = played ++ remaining
    state = %{state | seekers: seekers, rounds: length(seekers)}
    if remaining == [], do: finish(state), else: begin_round(state, context)
  end

  def timeout(%{phase: :seek} = state, :bot_step, context), do: bot_step(state, context)

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster) do
    visible = visible_ids(state, viewer)
    reveal? = state.phase in [:reveal, :game_ended]

    %{
      mode: :chameleon,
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
          &Map.take(state.flamingos[&1], [:id, :pos, :yaw, :pitch, :pose, :tagged])
        ),
      skins: Map.new(visible, &{&1, skin_view(state.skins[&1])}),
      versions: Map.take(state.versions, visible),
      hiders: hiders(state),
      scores: state.scores,
      round_points: if(reveal?, do: state.round_points, else: %{}),
      final_result: state.final_result
    }
  end

  defp begin_round(state, context) do
    {seed, rng} = :rand.uniform_s(1_000_000_000, state.rng)
    scene = Hotel.build(seed)
    round = state.round + 1
    seeker = Enum.at(state.seekers, round - 1)
    actives = actives(state)

    blank = Map.new(state.skins, fn {id, _} -> {id, blank_skin()} end)

    {flamingos, skins, rng} =
      Enum.reduce(actives, {%{}, blank, rng}, fn id, {fs, skins, rng} ->
        cond do
          bot?(state, id) and id != seeker ->
            taken = for {_, %{pos: pos}} <- fs, do: pos
            {spot, rng} = Hotel.hiding_spot(scene, taken, rng)
            f = %{flamingo(id, spot) | pitch: Map.get(spot, :pitch, 0.0)}
            {Map.put(fs, id, f), Map.put(skins, id, %{pattern: spot.pattern, faces: %{}}), rng}

          id == seeker ->
            {Map.put(fs, id, flamingo(id, Hotel.seeker_spot())), skins, rng}

          true ->
            taken = for {_, %{pos: pos}} <- fs, do: pos
            {spot, rng} = Hotel.open_spot(scene, taken, rng)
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
        finds: [],
        round_points: %{},
        bot_path: [],
        seek_started: nil,
        last_shot: nil,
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
      if bot?(state, state.seeker_id),
        do: [{:schedule_hint_timeout, :bot_step, @bot_step_ms}],
        else: [:cancel_hint_timeout]

    ok(state, [{:schedule_phase_timeout, :seek, state.seek_ms} | bots])
  end

  defp reveal(state) do
    hider_points =
      for hider <- hiders(state), state.phase == :seek, into: %{} do
        points =
          case state.flamingos[hider].tagged do
            %{ms: ms} -> div(ms, 1000) * 2
            nil -> div(state.seek_ms, 1000) * 2 + 100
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

    ok(%{state | phase: :game_ended, final_result: result}, [
      :cancel_phase_timeout,
      :cancel_hint_timeout
    ])
  end

  defp maybe_end_seek(state, reply \\ :ok) do
    done? = Enum.all?(hiders(state), &state.flamingos[&1].tagged)

    with {:ok, result} <-
           if(done? and state.phase == :seek, do: reveal(state), else: ok(state)),
         do: {:ok, %{result | reply: reply}}
  end

  defp penalise(state, context) do
    left = DateTime.diff(state.ends_at, context.now, :millisecond) - @miss_penalty_ms

    if left <= 0 do
      with {:ok, result} <- reveal(state), do: {:ok, %{result | reply: :miss}}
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

    case maybe_end_seek(state) do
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

  defp bot_spot(state, x, z, context) do
    eye = [x, @eye, z]
    yaw = state.flamingos[state.seeker_id].yaw

    Enum.reduce(hiders(state), {state, :ok}, fn id, {state, spotted} ->
      f = state.flamingos[id]
      [hx, _, hz] = center = Hotel.center(f)
      sight = max(0.0, 1 - distance(eye, center) / 9)
      forward = (hx - x) * :math.sin(yaw) + (hz - z) * :math.cos(yaw)
      {roll, rng} = :rand.uniform_s(state.rng)
      state = %{state | rng: rng}

      if f.tagged == nil and forward >= 0 and roll < 0.18 * sight and
           Hotel.clear?(
             state.scene,
             eye,
             center,
             @blockers ++ ~w(sofa bed armchair piano plant trolley)
           ) and
           roll < notice_chance(state, f, eye, center, context) * 0.18 * sight do
        {tag(state, id, context), {:found, id}}
      else
        {state, spotted}
      end
    end)
  end

  defp notice_chance(state, f, eye, center, context) do
    skin = state.skins[f.id]

    cond do
      f.moved_at && DateTime.diff(context.now, f.moved_at, :millisecond) < 2_000 ->
        1.0

      skin.pattern != nil ->
        0.1

      true ->
        colors = Hotel.background(state.scene, eye, center) |> Enum.map(&rgb/1)

        match =
          skin.faces
          |> Map.values()
          |> Enum.frequencies()
          |> Enum.reduce(0.0, fn {hex, count}, sum ->
            paint = rgb(hex)
            contrast = colors |> Enum.map(&distance(paint, &1)) |> Enum.min()
            sum + count * max(0, 1 - contrast / 180)
          end)

        1 - 0.9 * match / @faces
    end
  end

  defp rgb("#" <> hex), do: Base.decode16!(hex, case: :mixed) |> :binary.bin_to_list()

  defp valid_move?(%{seeker_id: id} = state, %{id: id} = f, move, context) do
    [x, y, z] = move.pos
    [sx, _, sz] = f.pos
    elapsed = DateTime.diff(context.now, f.moved_at || state.seek_started, :millisecond)

    y == 0 and distance(f.pos, move.pos) <= min(2.5, 0.3 + elapsed * 0.0042) and
      Hotel.clear?(state.scene, [sx, @eye, sz], [x, @eye, z], ["wall"])
  end

  defp valid_move?(state, f, move, _) do
    [_, y, _] = move.pos
    [x, _, z] = center = Hotel.center(move)

    Hotel.height_ok?(y, move.pose, move.pitch) and Hotel.walkable?(state.scene, x, z) and
      Hotel.clear?(state.scene, Hotel.center(f), center, ["wall"])
  end

  defp can_move?(%{phase: :hide} = state, actor), do: actor != state.seeker_id

  defp can_move?(%{phase: :seek} = state, actor),
    do: state.flamingos[actor].tagged == nil

  defp can_move?(_state, _actor), do: false

  defp can_paint?(%{phase: :hide} = state, actor),
    do: state.flamingos[actor] != nil and actor != state.seeker_id

  defp can_paint?(%{phase: :seek} = state, actor),
    do:
      state.flamingos[actor] != nil and actor != state.seeker_id and
        state.flamingos[actor].tagged == nil

  defp can_paint?(_state, _actor), do: false

  defp live_scope(%{phase: :hide} = state), do: {:players, hiders(state)}
  defp live_scope(_state), do: :all

  defp visible_ids(%{phase: :hide, seeker_id: viewer}, viewer), do: []
  defp visible_ids(state, _viewer), do: Map.keys(state.flamingos)

  defp role(state, viewer) do
    cond do
      not Map.has_key?(state.flamingos, viewer) -> :spectator
      viewer == state.seeker_id -> :seeker
      true -> :hider
    end
  end

  defp tag_reaches?(state, seeker, target, point) do
    with %{tagged: nil} = hider <- target != seeker && state.flamingos[target],
         %{pos: [sx, _, sz], yaw: yaw, pitch: pitch} <- state.flamingos[seeker] do
      eye = [sx, @eye, sz]
      range = distance(eye, point)
      horizontal = range * :math.cos(pitch)

      aim = [
        sx + horizontal * :math.sin(yaw),
        @eye - range * :math.sin(pitch),
        sz + horizontal * :math.cos(yaw)
      ]

      center = Hotel.center(hider)

      range <= @tag_range + 0.01 and distance(aim, point) <= 0.02 + range * 0.008 and
        distance(center, point) <= 0.5 and Hotel.clear?(state.scene, point, center, ["wall"]) and
        Hotel.clear?(state.scene, eye, point, @blockers)
    else
      _ -> false
    end
  end

  defp distance([x, y, z], [a, b, c]), do: :math.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2)

  defp tag(state, target, context) do
    actor = state.seeker_id
    ms = DateTime.diff(context.now, state.seek_started, :millisecond)
    points = 100 + round(50 * time_left(state, context))

    state
    |> update_in([:flamingos, target], &Map.put(&1, :tagged, %{by: actor, ms: ms}))
    |> Map.update!(:finds, &(&1 ++ [%{seeker: actor, hider: target, points: points}]))
    |> add_score(actor, points)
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
      pose: spot.pose,
      moved_at: nil,
      tagged: nil
    }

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
