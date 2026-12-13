defmodule Flamingo.GameModes.Arena.Bots do
  alias Flamingo.GameModes.Arena.{Grenades, Level, Pickups, Rules}

  @range 160
  @reaction_ticks 8
  @wobble 0.12

  def hunter, do: %{target: nil, since: 0}

  def inputs(state) when map_size(state.bots) == 0, do: {%{}, %{}}

  def inputs(state) do
    humans =
      for {id, p} <- Map.drop(state.players, Map.keys(state.bots)),
          p.alive,
          do: {id, p}

    fields = Map.new(humans, fn {id, p} -> {id, field(p, state.level)} end)

    decisions =
      Map.new(state.bots, fn {id, brain} ->
        {id, decide(state, Map.put(state.players[id], :id, id), brain, humans, fields)}
      end)

    {Map.new(decisions, fn {id, {input, _}} -> {id, [input]} end),
     Map.new(decisions, fn {id, {_, brain}} -> {id, brain} end)}
  end

  defp decide(state, %{alive: true} = me, brain, humans, fields) do
    danger = Enum.min_by(state.grenades, &distance(me, &1), fn -> nil end)

    if danger && distance(me, danger) < Grenades.radius() + 25 do
      {x, y} = toward(danger, me)
      move = if {x, y} == {0, 0}, do: {1, 0}, else: {x, y}
      {input(state, me, move, me.aim, false), %{brain | target: nil}}
    else
      hunt(state, me, brain, humans, fields)
    end
  end

  defp decide(state, me, brain, _humans, _fields), do: idle(state, me, brain)

  defp hunt(state, me, brain, humans, fields) do
    case nearest(me, humans) do
      nil ->
        idle(state, me, brain)

      {target_id, target} ->
        seen = Rules.sees?(me, target, state.level.walls)
        open = Rules.clear?(me, target, state.level.walls, :movement)
        range = distance(me, target)
        brain = watch(brain, target_id, seen, state.tick)

        pickup =
          Enum.find(state.pickups.active, fn item ->
            distance(me, item) <= @range and Pickups.collect(item.kind, me) != nil and
              Rules.clear?(me, item, state.level.walls, :movement)
          end)

        move =
          cond do
            pickup -> toward(me, pickup)
            open and range <= @range -> {0, 0}
            open -> toward(me, target)
            true -> step(me, fields[target_id])
          end

        aim =
          case {seen, move} do
            {true, _} -> aim_at(state, me, target)
            {false, {0, 0}} -> me.aim
            {false, {x, y}} -> :math.atan2(y, x)
          end

        fire = fire?(state, brain, seen)
        toss = fire and open and me.grenades > 0 and range >= 300 and range <= 410
        action = input(state, me, move, aim, fire and not toss)
        {Map.put(action, :throw, toss), brain}
    end
  end

  defp idle(state, me, brain),
    do: {input(state, me, {0, 0}, me.aim, false), %{brain | target: nil}}

  defp input(state, me, move, aim, fire),
    do: %{seq: me.seq + 1, move: move, aim: aim, fire: fire, reload: false, view_tick: state.tick}

  defp watch(brain, target, true, _tick) when brain.target == target, do: brain
  defp watch(brain, target, true, tick), do: %{brain | target: target, since: tick}
  defp watch(brain, _target, false, _tick), do: %{brain | target: nil}

  defp fire?(state, brain, seen),
    do: state.settings.bots_fire and seen and state.tick - brain.since >= @reaction_ticks

  defp aim_at(state, me, target),
    do:
      :math.atan2(target.y - me.y, target.x - me.x) +
        @wobble * :math.sin(state.tick * 0.3 + :erlang.phash2(me.id))

  defp nearest(me, candidates),
    do: Enum.min_by(candidates, fn {_, p} -> distance(me, p) end, fn -> nil end)

  defp distance(a, b), do: :math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2)

  defp toward(me, point) do
    d = distance(me, point)
    if d < 1, do: {0, 0}, else: {(point.x - me.x) / d, (point.y - me.y) / d}
  end

  defp step(me, field) do
    {x, y} = Level.cell_of(me)

    options =
      for dx <- -1..1,
          dy <- -1..1,
          {dx, dy} != {0, 0},
          next <- [{x + dx, y + dy}],
          Map.has_key?(field, next),
          dx == 0 or dy == 0 or
            (Map.has_key?(field, {x + dx, y}) and Map.has_key?(field, {x, y + dy})),
          do: next

    case Enum.min_by(options, &field[&1], fn -> nil end) do
      nil -> {0, 0}
      next -> toward(me, Level.centre(next))
    end
  end

  defp field(target, level) do
    start = Level.cell_of(target)
    spread(:queue.from_list([start]), %{start => 0}, level)
  end

  defp spread(queue, field, %{layout: layout, blocked: walls} = level) do
    case :queue.out(queue) do
      {:empty, _} ->
        field

      {{:value, {x, y} = cell}, rest} ->
        d = field[cell] + 1

        {queue, field} =
          for {i, j} = next <- [{x + 1, y}, {x - 1, y}, {x, y + 1}, {x, y - 1}],
              i >= 0 and j >= 0 and i * 30 < layout.width and j * 30 < layout.height,
              not Map.has_key?(walls, next),
              not Map.has_key?(field, next),
              reduce: {rest, field} do
            {queue, field} -> {:queue.in(next, queue), Map.put(field, next, d)}
          end

        spread(queue, field, level)
    end
  end
end
