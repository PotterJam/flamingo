defmodule Flamingo.GameModes.Arena.Rules do
  alias Flamingo.GameModes.Arena.Level

  @tick_rate 30
  @view %{width: 960, height: 540}
  @radius 14
  @speed 240
  @max_health 100
  @far 1.0e9
  @pistol %{magazine: 8, cooldown: 4, reload: 36, damage: 34, knockback: 10}

  def tick_rate, do: @tick_rate
  def width, do: Level.width()
  def height, do: Level.height()
  def radius, do: @radius
  def pistol, do: @pistol
  def max_health, do: @max_health

  def world,
    do: %{
      width: width(),
      height: height(),
      view: @view,
      radius: @radius,
      speed: @speed,
      tick_rate: @tick_rate,
      pistol: @pistol,
      max_health: @max_health,
      cell: Level.cell(),
      walls: Level.walls()
    }

  def move(player, {0, 0}), do: player

  def move(player, {x, y}) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)
    Map.merge(player, settle(%{x: player.x + x * step, y: player.y + y * step}))
  end

  def settle(point) do
    {x0, y0} = Level.cell_of(%{x: point.x - @radius, y: point.y - @radius})
    {x1, y1} = Level.cell_of(%{x: point.x + @radius, y: point.y + @radius})

    for y <- y0..y1, x <- x0..x1, Level.solid?(x, y), reduce: point do
      at -> push(at, x, y)
    end
  end

  defp push(at, x, y) do
    cell = Level.cell()
    dx = at.x - clamp(at.x, x * cell, (x + 1) * cell)
    dy = at.y - clamp(at.y, y * cell, (y + 1) * cell)
    d2 = dx * dx + dy * dy

    if d2 > 0 and d2 < @radius * @radius do
      d = :math.sqrt(d2)
      k = (@radius - d) / d
      %{at | x: at.x + dx * k, y: at.y + dy * k}
    else
      at
    end
  end

  def clear?(from, to) do
    dx = to.x - from.x
    dy = to.y - from.y
    distance = :math.sqrt(dx * dx + dy * dy)
    distance == 0 or sight(from, dx / distance, dy / distance) >= distance
  end

  def sight(from, dx, dy) do
    cell = Level.cell()
    {cx, cy} = Level.cell_of(from)
    {sx, tx, ddx} = axis(from.x, cx, dx, cell)
    {sy, ty, ddy} = axis(from.y, cy, dy, cell)
    walk(cx, cy, sx, sy, tx, ty, ddx, ddy)
  end

  defp axis(p, at, d, cell) when d > 0, do: {1, ((at + 1) * cell - p) / d, cell / d}
  defp axis(p, at, d, cell) when d < 0, do: {-1, (at * cell - p) / d, -cell / d}
  defp axis(_p, _at, _d, _cell), do: {0, @far, @far}

  defp walk(cx, cy, sx, sy, tx, ty, ddx, ddy) when tx < ty do
    cx = cx + sx

    if Level.solid?(cx, cy),
      do: tx,
      else: walk(cx, cy, sx, sy, tx + ddx, ty, ddx, ddy)
  end

  defp walk(cx, cy, sx, sy, tx, ty, ddx, ddy) do
    cy = cy + sy

    if Level.solid?(cx, cy),
      do: ty,
      else: walk(cx, cy, sx, sy, tx, ty + ddy, ddx, ddy)
  end

  defp clamp(value, low, high), do: value |> max(low) |> min(high)
end
