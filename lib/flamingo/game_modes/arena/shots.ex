defmodule Flamingo.GameModes.Arena.Shots do
  alias Flamingo.GameModes.Arena.{Rewind, Rules}
  import Flamingo.GameModes.Arena.Strikes, only: [is_melee: 1]

  @jitter_ticks 2
  @close_range 130

  def loaded(ammo), do: %{weapon: :pistol, ammo: ammo, cooldown: 0, reloading: 0}
  def unarmed, do: %{weapon: :fists, ammo: 0, cooldown: 0, reloading: 0}

  def nearly_ready?(player), do: max(player.cooldown, player.reloading) in 1..@jitter_ticks

  def tick(player) do
    player = %{player | cooldown: max(player.cooldown - 1, 0)}

    case player.reloading do
      1 -> %{player | reloading: 0, ammo: Rules.pistol().magazine}
      0 -> player
      left -> %{player | reloading: left - 1}
    end
  end

  def trigger(_id, %{weapon: weapon} = player, _input, fired, _magazines) when is_melee(weapon),
    do: {player, fired}

  def trigger(_id, %{reloading: left} = player, _input, fired, _magazines) when left > 0,
    do: {player, fired}

  def trigger(id, player, input, fired, magazines) do
    gun = if player.weapon == :shotgun, do: Rules.shotgun(), else: Rules.pistol()

    reloads = magazines == :infinite and player.weapon == :pistol

    cond do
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
        reloading = if reloads and ammo == 0, do: gun.reload, else: 0
        {%{player | ammo: ammo, cooldown: gun.cooldown, reloading: reloading}, [shot | fired]}

      reloads and input.reload and player.ammo < gun.magazine ->
        {%{player | reloading: gun.reload}, fired}

      true ->
        {player, fired}
    end
  end

  def resolve(shot, tick, history, players, walls) do
    at = Rewind.seen_at(shot.view_tick, tick)
    seen = Rewind.players(players, history, at, shot.shooter)

    rays =
      for offset <- shot.gun.spread do
        jitter =
          if abs(offset) > :math.pi() / 36,
            do: :math.sin(shot.seq + offset * 100) * 0.035,
            else: 0

        ray(shot, shot.aim + offset + jitter, seen, walls)
      end

    counts = Enum.frequencies_by(rays, fn {ray, _} -> ray.hit end)

    for {ray, impacts} <- rays do
      death = if ray.hit && counts[ray.hit] >= 3, do: :blast, else: :shot
      {{ray, death}, impacts}
    end
  end

  defp ray(shot, aim, seen, walls) do
    dx = :math.cos(aim)
    dy = :math.sin(aim)

    {wall, pieces} = Rules.trace(shot, dx, dy, walls, shot.gun.range)

    hit =
      for {id, %{alive: true} = target} <- seen,
          id != shot.shooter,
          distance = along(shot, dx, dy, target),
          distance < wall,
          do: {id, distance}

    {target, length} = Enum.min_by(hit, &elem(&1, 1), fn -> {nil, wall} end)

    result = %{
      shooter: shot.shooter,
      flash: if(aim == shot.aim, do: shot.weapon),
      expired: length == shot.gun.range,
      hit: target,
      damage: if(target, do: damage(shot, length), else: 0),
      body: target && knocked(Map.take(seen[target], [:x, :y]), dx, dy, walls),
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

  defp along(shot, dx, dy, target) do
    ox = target.x - shot.x
    oy = target.y - shot.y
    t = ox * dx + oy * dy
    radius = Rules.hit_radius()
    if t > 0 and ox * ox + oy * oy - t * t <= radius * radius, do: t
  end
end
