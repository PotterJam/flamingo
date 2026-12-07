defmodule Flamingo.GameModes.Arena.Bots do
  alias Flamingo.GameModes.Arena.{Level, Rules}

  @range 160
  @reaction_ticks 8
  @wobble 0.12
  @fires false

  def hunter, do: %{kind: :hunter, target: nil, since: 0}
  def sentry(home), do: %{kind: :sentry, home: home, target: nil, since: 0}

  def homes(bots),
    do: for({id, %{kind: :sentry, home: home}} <- bots, into: %{}, do: {id, home})

  def inputs(state) do
    humans =
      for {id, p} <- Map.drop(state.players, Map.keys(state.bots)),
          is_nil(p.dead_until),
          do: {id, p}

    fields =
      if Enum.any?(state.bots, &match?({_, %{kind: :hunter}}, &1)),
        do: Map.new(humans, fn {id, p} -> {id, field(p)} end),
        else: %{}

    decisions =
      Map.new(state.bots, fn {id, brain} ->
        {id, decide(state, Map.put(state.players[id], :id, id), brain, humans, fields)}
      end)

    {Map.new(decisions, fn {id, {input, _}} -> {id, [input]} end),
     Map.new(decisions, fn {id, {_, brain}} -> {id, brain} end)}
  end

  defp decide(state, %{dead_until: nil} = me, %{kind: :hunter} = brain, humans, fields) do
    case nearest(me, humans) do
      nil ->
        idle(state, me, brain)

      {target_id, target} ->
        seen = Rules.sees?(me, target)
        open = Rules.clear?(me, target)
        brain = watch(brain, target_id, seen, state.tick)

        move =
          cond do
            open and distance(me, target) <= @range -> {0, 0}
            open -> toward(me, target)
            true -> step(me, fields[target_id])
          end

        aim =
          case {seen, move} do
            {true, _} -> aim_at(state, me, target)
            {false, {0, 0}} -> me.aim
            {false, {x, y}} -> :math.atan2(y, x)
          end

        {input(state, me, move, aim, fire?(state, brain, seen)), brain}
    end
  end

  defp decide(state, %{dead_until: nil} = me, %{kind: :sentry} = brain, humans, _fields) do
    case nearest(me, Enum.filter(humans, fn {_, p} -> Rules.sees?(me, p) end)) do
      nil ->
        idle(state, me, brain)

      {target_id, target} ->
        brain = watch(brain, target_id, true, state.tick)
        {input(state, me, {0, 0}, aim_at(state, me, target), fire?(state, brain, true)), brain}
    end
  end

  defp decide(state, me, brain, _humans, _fields), do: idle(state, me, brain)

  defp idle(state, me, brain),
    do: {input(state, me, {0, 0}, me.aim, false), %{brain | target: nil}}

  defp input(state, me, move, aim, fire),
    do: %{seq: me.seq, move: move, aim: aim, fire: fire, reload: false, view_tick: state.tick}

  defp watch(brain, target, true, _tick) when brain.target == target, do: brain
  defp watch(brain, target, true, tick), do: %{brain | target: target, since: tick}
  defp watch(brain, _target, false, _tick), do: %{brain | target: nil}

  defp fire?(state, brain, seen),
    do: @fires and seen and state.tick - brain.since >= @reaction_ticks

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
          dx == 0 or dy == 0 or not (Level.solid?(x + dx, y) or Level.solid?(x, y + dy)),
          do: next

    case Enum.min_by(options, &field[&1], fn -> nil end) do
      nil -> {0, 0}
      next -> toward(me, Level.centre(next))
    end
  end

  defp field(target) do
    start = Level.cell_of(target)
    spread(:queue.from_list([start]), %{start => 0})
  end

  defp spread(queue, field) do
    case :queue.out(queue) do
      {:empty, _} ->
        field

      {{:value, {x, y} = cell}, rest} ->
        d = field[cell] + 1

        {queue, field} =
          for next <- [{x + 1, y}, {x - 1, y}, {x, y + 1}, {x, y - 1}],
              not Level.solid?(elem(next, 0), elem(next, 1)),
              not Map.has_key?(field, next),
              reduce: {rest, field} do
            {queue, field} -> {:queue.in(next, queue), Map.put(field, next, d)}
          end

        spread(queue, field)
    end
  end
end
