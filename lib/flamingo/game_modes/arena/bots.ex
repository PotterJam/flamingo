defmodule Flamingo.GameModes.Arena.Bots do
  alias Flamingo.GameModes.Arena.{BotMovement, Grenades, Level, Navigation, Rules}
  import Flamingo.GameModes.Arena.Geometry, only: [distance: 2]
  import Flamingo.GameModes.Arena.Strikes, only: [is_melee: 1]

  @pistol_interval 10
  @melee_range 70

  def hunter,
    do: %{target: nil, ready: 0, scan: 0, next_shot: 0, danger: nil, route: nil, lead: nil}

  def inputs(%{settings: %{practice: practice}, bots: bots}) when practice in [:shotgun, :fists],
    do: {%{}, bots}

  def inputs(state) do
    for {id, brain} <- state.bots, me = state.players[id], me.alive, reduce: {%{}, state.bots} do
      {inputs, bots} ->
        {input, brain} = decide(state, id, me, brain)
        {Map.put(inputs, id, [input]), Map.put(bots, id, brain)}
    end
  end

  defp decide(state, id, me, brain) do
    {danger, escape} = danger(state, me, brain.danger)
    brain = %{brain | danger: danger, lead: lead(state, id, me, brain.lead)}

    if escape do
      move = {me.x - escape.x, me.y - escape.y}
      move = if move == {0, 0}, do: {1, 0}, else: move
      {input(state, me, move, me.aim), %{brain | target: nil, route: nil}}
    else
      {brain, lane} = look(state, id, me, brain)
      target = state.players[brain.target]
      plan = if target && state.tick < brain.ready, do: :waiting, else: lane
      {move, route} = BotMovement.choose(state, me, target, plan, brain.lead, brain.route)
      action = action(state, me, move, target, brain.ready, plan)
      brain = %{brain | route: route}

      cond do
        me.weapon != :pistol or not action.fire -> {action, brain}
        state.tick < brain.next_shot -> {%{action | fire: false}, brain}
        true -> {action, %{brain | next_shot: state.tick + @pistol_interval}}
      end
    end
  end

  defp lead(state, id, me, current) do
    heard = Enum.reject(state.pings.sent, &(&1.player == id))
    stale = current && Enum.any?(heard, &(&1.player == current.player))
    leads = if current && not stale, do: [current | heard], else: heard

    leads
    |> Enum.filter(&(match?(%{alive: true}, state.players[&1.player]) and distance(me, &1) >= 40))
    |> Enum.sort_by(&distance(me, &1))
    |> Enum.find(&(&1 == current or reachable?(me, &1, state.level.grid)))
  end

  defp reachable?(me, point, grid) do
    field = Navigation.field(Level.cell_of(point), grid)
    Navigation.step(Level.cell_of(me), field) != nil
  end

  defp danger(state, me, previous) do
    nearby =
      for g <- state.grenades,
          distance(me, g) < Grenades.radius() + 25,
          not state.settings.fog or Rules.clear?(me, g, state.level.walls, :sight),
          do: g

    case Enum.min_by(nearby, &distance(me, &1), fn -> nil end) do
      nil ->
        {nil, nil}

      %{shooter: id, seq: seq} = grenade ->
        case previous do
          {^id, ^seq, at} -> {previous, if(state.tick >= at, do: grenade)}
          _ -> {{id, seq, state.tick + Enum.random(14..25)}, nil}
        end
    end
  end

  defp look(state, id, me, brain) do
    current = state.players[brain.target]
    seen = current != nil and current.alive and visible?(state, me, current)

    cond do
      seen and Rules.clear?(me, current, state.level.walls, :fire) ->
        {brain, :open}

      state.tick < brain.scan and (brain.target == nil or seen) ->
        {brain, :blocked}

      true ->
        {target, lane} =
          state.players
          |> Enum.filter(fn {other, p} -> other != id and p.alive end)
          |> Enum.sort_by(fn {_, p} -> distance(me, p) end)
          |> Enum.reduce_while({nil, :blocked}, fn {other, p}, {fallback, _} = acc ->
            cond do
              not visible?(state, me, p) -> {:cont, acc}
              Rules.clear?(me, p, state.level.walls, :fire) -> {:halt, {other, :open}}
              true -> {:cont, {fallback || other, :blocked}}
            end
          end)

        brain = %{brain | scan: state.tick + Enum.random(4..6)}

        if target && target != brain.target do
          {%{brain | target: target, ready: state.tick + Enum.random(9..15)}, lane}
        else
          {%{brain | target: target}, lane}
        end
    end
  end

  defp visible?(state, me, p) do
    Rules.in_view?(me, p, state.level.layout) and
      (not state.settings.fog or Rules.sees?(me, p, state.level.walls))
  end

  defp action(state, me, {x, y} = move, nil, _, _) do
    aim = if move == {0, 0}, do: me.aim, else: :math.atan2(y, x)
    low = state.settings.magazines == :infinite and me.weapon == :pistol and me.ammo <= 3
    %{input(state, me, move, aim) | reload: low}
  end

  defp action(state, me, move, target, ready, plan) do
    range = distance(me, target)
    elapsed = state.tick - ready

    aim =
      if elapsed >= -5 and rem(elapsed, 5) == 0 do
        error = (2 * :rand.uniform() - 1) * (0.09 + 16 / max(range, 40))
        :math.atan2(target.y - me.y, target.x - me.x) + error
      else
        me.aim
      end

    fire = state.settings.bots_fire and plan == :open and me.reloading == 0

    toss =
      fire and me.grenades > 0 and range >= 300 and range <= 410 and
        Rules.clear?(me, target, state.level.walls, :movement)

    empty = me.weapon != :fists and me.ammo == 0
    close = not is_melee(me.weapon) or range <= @melee_range

    %{
      input(state, me, move, aim)
      | fire: fire and close and not toss and not empty,
        throw: toss,
        toss: fire and empty and not toss
    }
  end

  defp input(state, me, move, aim),
    do: %{
      seq: me.seq + 1,
      move: move,
      aim: aim,
      fire: false,
      throw: false,
      toss: false,
      reload: false,
      view_tick: state.tick
    }
end
