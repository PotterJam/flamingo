defmodule Flamingo.GameModes.Arena.Grenades do
  alias Flamingo.GameModes.Arena.{Geometry, Rules}

  @speed 1080
  @falloff_start 79
  @radius 145
  @fuse 34
  @flight 10

  def radius, do: @radius

  def launch(id, before, player) do
    speed = @speed / Rules.tick_rate()

    %{
      shooter: id,
      seq: player.seq,
      x: player.x,
      y: player.y,
      vx: speed * :math.cos(player.aim) + (player.x - before.x),
      vy: speed * :math.sin(player.aim) + (player.y - before.y),
      bounced: false,
      fuse: @fuse
    }
  end

  def step(grenades, walls) do
    grenades
    |> Enum.map(&move(%{&1 | fuse: &1.fuse - 1}, walls))
    |> Enum.split_with(&(&1.fuse > 0))
  end

  defp move(%{vx: 0, vy: 0} = g, _walls), do: g

  defp move(g, walls) do
    contact =
      Enum.reduce(walls, nil, fn {p, _}, first ->
        case Geometry.contact(g, g.vx, g.vy, p, 5) do
          nil -> first
          hit when is_nil(first) or hit < first -> hit
          _ -> first
        end
      end)

    case contact do
      nil ->
        drag = if g.bounced, do: 0.8, else: 0.935
        g = %{g | x: g.x + g.vx, y: g.y + g.vy, vx: g.vx * drag, vy: g.vy * drag}

        cond do
          g.vx ** 2 + g.vy ** 2 < 1 -> rest(g)
          g.fuse == @fuse - @flight and not g.bounced -> bounce(g, 0, 0)
          true -> g
        end

      {t, nx, ny} ->
        g = %{g | x: g.x + g.vx * (t - 0.001), y: g.y + g.vy * (t - 0.001)}
        if g.bounced, do: rest(g), else: bounce(g, nx, ny)
    end
  end

  defp rest(g), do: %{g | vx: 0, vy: 0, fuse: min(g.fuse, 10)}

  defp bounce(g, nx, ny) do
    dot = g.vx * nx + g.vy * ny
    %{g | bounced: true, vx: (g.vx - 2 * dot * nx) * 0.36, vy: (g.vy - 2 * dot * ny) * 0.36}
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
