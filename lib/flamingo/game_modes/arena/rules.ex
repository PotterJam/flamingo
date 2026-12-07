defmodule Flamingo.GameModes.Arena.Rules do
  @tick_rate 30
  @width 960
  @height 540
  @radius 14
  @speed 240
  @max_health 100
  @pistol %{magazine: 8, cooldown: 4, reload: 36, damage: 34, knockback: 10}

  def tick_rate, do: @tick_rate
  def width, do: @width
  def height, do: @height
  def radius, do: @radius
  def pistol, do: @pistol
  def max_health, do: @max_health

  def world,
    do: %{
      width: @width,
      height: @height,
      radius: @radius,
      speed: @speed,
      tick_rate: @tick_rate,
      pistol: @pistol,
      max_health: @max_health
    }

  def move(player, {0, 0}), do: player

  def move(player, {x, y}) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)
    Map.merge(player, inside(%{x: player.x + x * step, y: player.y + y * step}))
  end

  def inside(point),
    do: %{
      x: clamp(point.x, @radius, @width - @radius),
      y: clamp(point.y, @radius, @height - @radius)
    }

  def edge(from, dx, dy) do
    [
      dx > 0 && (@width - from.x) / dx,
      dx < 0 && -from.x / dx,
      dy > 0 && (@height - from.y) / dy,
      dy < 0 && -from.y / dy
    ]
    |> Enum.filter(&is_float/1)
    |> Enum.min()
  end

  defp clamp(value, low, high), do: value |> max(low) |> min(high)
end
