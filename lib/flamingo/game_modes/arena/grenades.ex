defmodule Flamingo.GameModes.Arena.Grenades do
  alias Flamingo.GameModes.Arena.{Geometry, Rules}

  @falloff_start 79
  @radius 145
  @size 5
  @tuning %{
    speed: 1080,
    momentum: 1,
    air: 0.935,
    flight: 10,
    bounce: 0.36,
    body: nil,
    slide: 0.8,
    fuse: 34,
    rest: 10
  }

  def radius, do: @radius
  def tuning, do: @tuning

  def launch(id, before, player, tuning) do
    speed = tuning.speed / Rules.tick_rate()

    %{
      shooter: id,
      seq: player.seq,
      x: player.x,
      y: player.y,
      vx: speed * :math.cos(player.aim) + tuning.momentum * (player.x - before.x),
      vy: speed * :math.sin(player.aim) + tuning.momentum * (player.y - before.y),
      bounced: false,
      fuse: tuning.fuse,
      tuning: tuning
    }
  end

  def step(grenades, walls, bodies \\ []) do
    grenades
    |> Enum.map(&move(%{&1 | fuse: &1.fuse - 1}, walls, bodies))
    |> Enum.split_with(&(&1.fuse > 0))
  end

  defp move(%{vx: 0, vy: 0} = g, _walls, _bodies), do: g

  defp move(g, walls, bodies) do
    case first_contact(g, walls, bodies) do
      nil ->
        drag = if g.bounced, do: g.tuning.slide, else: g.tuning.air
        g = %{g | x: g.x + g.vx, y: g.y + g.vy, vx: g.vx * drag, vy: g.vy * drag}

        cond do
          g.vx ** 2 + g.vy ** 2 < 1 ->
            rest(g)

          g.fuse == g.tuning.fuse - g.tuning.flight and not g.bounced ->
            bounce(g, {0, 0}, {0, 0}, g.tuning.bounce)

          true ->
            g
        end

      {t, normal, velocity, keep} ->
        g = %{g | x: g.x + g.vx * (t - 0.001), y: g.y + g.vy * (t - 0.001)}
        if g.bounced, do: rest(g), else: bounce(g, normal, velocity, keep)
    end
  end

  defp rest(g), do: %{g | vx: 0, vy: 0, fuse: min(g.fuse, g.tuning.rest)}

  defp bounce(g, {nx, ny}, {ux, uy}, keep) do
    vx = g.vx - ux
    vy = g.vy - uy
    dot = vx * nx + vy * ny

    %{
      g
      | bounced: true,
        vx: ux + (vx - 2 * dot * nx) * keep,
        vy: uy + (vy - 2 * dot * ny) * keep
    }
  end

  defp first_contact(g, walls, bodies) do
    wall =
      with {t, nx, ny} <- Geometry.first_contact(g, g.vx, g.vy, walls, @size),
           do: {t, {nx, ny}, {0, 0}, g.tuning.bounce}

    released = g.fuse == g.tuning.fuse - 1

    hits =
      for {id, before, player} <- bodies,
          g.tuning.body != nil,
          not (released and id == g.shooter),
          do: body_contact(g, before, player)

    [wall | hits]
    |> Enum.reject(&is_nil/1)
    |> Enum.min_by(&elem(&1, 0), fn -> nil end)
  end

  defp body_contact(g, before, player) do
    reach = Rules.hit_radius() + @size
    ux = player.x - before.x
    uy = player.y - before.y
    x = g.x - before.x
    y = g.y - before.y
    dx = g.vx - ux
    dy = g.vy - uy
    a = dx * dx + dy * dy
    b = x * dx + y * dy
    c = x * x + y * y - reach * reach
    room = b * b - a * c

    if c >= 0 and b < 0 and room >= 0 do
      t = (-b - :math.sqrt(room)) / a

      if t <= 1,
        do: {t, {(x + dx * t) / reach, (y + dy * t) / reach}, {ux, uy}, g.tuning.body}
    end
  end

  defp damage(distance) when distance < @falloff_start, do: Rules.max_health()

  defp damage(distance) do
    progress = (distance - @falloff_start) / (@radius - @falloff_start)
    ceil((Rules.max_health() - 1) * (1 - progress ** 2))
  end

  def explode(g, players, walls) do
    solid = Enum.filter(walls, fn {p, _} -> is_nil(p.hits) end)

    impacts =
      for {p, id} <- walls,
          p.hits != nil,
          d = Geometry.separation(g, p),
          d < @radius,
          Rules.clear?(g, p, solid, :movement),
          _ <- 1..if(d < @radius * 0.8, do: p.hits, else: 1),
          do: {id, round(:math.atan2(p.y - g.y, p.x - g.x) * 180 / :math.pi())}

    hits =
      for {id, %{alive: true} = p} <- players,
          d = :math.sqrt((p.x - g.x) ** 2 + (p.y - g.y) ** 2),
          d < @radius,
          Rules.clear?(g, p, solid, :movement) do
        push = 12 / max(d, 1)
        body = Rules.settle(%{x: p.x + (p.x - g.x) * push, y: p.y + (p.y - g.y) * push}, walls)

        %{
          shooter: g.shooter,
          hit: id,
          damage: damage(d),
          body: body,
          x1: g.x,
          y1: g.y,
          x2: p.x,
          y2: p.y
        }
      end

    {hits, impacts}
  end
end
