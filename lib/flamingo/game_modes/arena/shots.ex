defmodule Flamingo.GameModes.Arena.Shots do
  alias Flamingo.GameModes.Arena.Rules

  @rewind_ticks 10
  @history_ticks 12
  @jitter_ticks 2
  @close_range 130

  def loaded, do: %{weapon: :pistol, ammo: Rules.pistol().magazine, cooldown: 0, reloading: 0}

  def nearly_ready?(player), do: max(player.cooldown, player.reloading) in 1..@jitter_ticks

  def tick(player) do
    player = %{player | cooldown: max(player.cooldown - 1, 0)}

    case player.reloading do
      1 -> %{player | reloading: 0, ammo: Rules.pistol().magazine}
      0 -> player
      left -> %{player | reloading: left - 1}
    end
  end

  def trigger(id, player, input, fired) do
    gun = if player.weapon == :shotgun, do: Rules.shotgun(), else: Rules.pistol()

    cond do
      player.reloading > 0 ->
        {player, fired}

      input.fire and player.cooldown == 0 and player.ammo > 0 ->
        shot = %{
          shooter: id,
          seq: input.seq,
          weapon: player.weapon,
          gun: gun,
          x: player.x,
          y: player.y,
          aim: input.aim + Rules.deviation(gun, input.seq),
          view_tick: input.view_tick
        }

        ammo = player.ammo - 1
        reloading = if ammo == 0 and player.weapon == :pistol, do: gun.reload, else: 0
        {%{player | ammo: ammo, cooldown: gun.cooldown, reloading: reloading}, [shot | fired]}

      input.reload and player.weapon == :pistol and player.ammo < gun.magazine ->
        {%{player | reloading: gun.reload}, fired}

      true ->
        {player, fired}
    end
  end

  def record(history, tick, players) do
    positions =
      for {id, %{alive: true} = p} <- players, into: %{}, do: {id, %{x: p.x, y: p.y}}

    Enum.take([{tick, positions} | history], @history_ticks)
  end

  def resolve(shot, tick, history, players, walls) do
    at = shot.view_tick |> max(tick - @rewind_ticks) |> min(tick)
    seen = positions_at(history, at)

    rays =
      for offset <- shot.gun.spread do
        jitter =
          if abs(offset) > :math.pi() / 36,
            do: :math.sin(shot.seq + offset * 100) * 0.035,
            else: 0

        ray(shot, shot.aim + offset + jitter, seen, players, walls)
      end

    counts = Enum.frequencies_by(rays, fn {ray, _} -> ray.hit end)

    for {ray, impacts} <- rays do
      death = if ray.hit && counts[ray.hit] >= 3, do: :blast, else: :shot
      {{ray, death}, impacts}
    end
  end

  defp ray(shot, aim, seen, players, walls) do
    dx = :math.cos(aim)
    dy = :math.sin(aim)

    {wall, pieces} = Rules.trace(shot, dx, dy, walls, shot.gun.range)

    hit =
      for {id, %{alive: true} = p} <- players,
          id != shot.shooter,
          distance = along(shot, dx, dy, Map.get(seen, id, p)),
          distance < wall,
          do: {id, distance}

    {target, length} = Enum.min_by(hit, &elem(&1, 1), fn -> {nil, wall} end)

    result = %{
      shooter: shot.shooter,
      flash: if(aim == shot.aim, do: shot.weapon),
      expired: length == shot.gun.range,
      hit: target,
      damage: if(target, do: damage(shot, length), else: 0),
      body: target && knocked(Map.get(seen, target, players[target]), dx, dy, walls),
      x1: shot.x,
      y1: shot.y,
      x2: shot.x + dx * length,
      y2: shot.y + dy * length
    }

    direction = round(aim * 180 / :math.pi())
    {result, for({id, distance} <- pieces, distance <= length, do: {id, direction})}
  end

  defp damage(%{weapon: :shotgun, gun: gun}, distance) do
    falloff = ((distance - @close_range) / 80) |> max(0) |> min(1)
    round(gun.damage * (2 - falloff))
  end

  defp damage(shot, _distance), do: shot.gun.damage

  defp knocked(at, dx, dy, walls) do
    push = Rules.pistol().knockback
    Rules.settle(%{x: at.x + dx * push, y: at.y + dy * push}, walls)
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
    radius = Rules.hit_radius()
    if t > 0 and ox * ox + oy * oy - t * t <= radius * radius, do: t
  end
end
