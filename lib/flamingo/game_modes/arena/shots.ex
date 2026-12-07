defmodule Flamingo.GameModes.Arena.Shots do
  alias Flamingo.GameModes.Arena.Rules

  @rewind_ticks 4.5
  @history_ticks 6

  def trigger(id, player, input, fired) do
    reload = max(player.reload - 1, 0)

    if input.fire and reload == 0 do
      shot = %{shooter: id, x: player.x, y: player.y, aim: input.aim, view_tick: input.view_tick}
      {%{player | reload: Rules.reload_inputs()}, [shot | fired]}
    else
      {%{player | reload: reload}, fired}
    end
  end

  def record(history, tick, players) do
    positions =
      for {id, %{dead_until: nil} = p} <- players, into: %{}, do: {id, %{x: p.x, y: p.y}}

    Enum.take([{tick, positions} | history], @history_ticks)
  end

  def resolve(shot, tick, history, players) do
    at = shot.view_tick |> max(tick - @rewind_ticks) |> min(tick)
    seen = positions_at(history, at)
    dx = :math.cos(shot.aim)
    dy = :math.sin(shot.aim)

    hit =
      for {id, %{dead_until: nil} = p} <- players,
          id != shot.shooter,
          distance = along(shot, dx, dy, Map.get(seen, id, p)),
          do: {id, distance}

    {target, length} = Enum.min_by(hit, &elem(&1, 1), fn -> {nil, Rules.edge(shot, dx, dy)} end)

    %{
      shooter: shot.shooter,
      hit: target,
      x1: shot.x,
      y1: shot.y,
      x2: shot.x + dx * length,
      y2: shot.y + dy * length
    }
  end

  defp positions_at(history, at) do
    from = floor(at)
    t = at - from

    case {List.keyfind(history, from, 0), List.keyfind(history, from + 1, 0)} do
      {{_, a}, {_, b}} ->
        Map.new(a, fn {id, p} ->
          q = Map.get(b, id, p)
          {id, %{x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}}
        end)

      {{_, a}, nil} ->
        a

      _ ->
        %{}
    end
  end

  defp along(shot, dx, dy, target) do
    ox = target.x - shot.x
    oy = target.y - shot.y
    t = ox * dx + oy * dy
    radius = Rules.radius()
    if t > 0 and ox * ox + oy * oy - t * t <= radius * radius, do: t
  end
end
