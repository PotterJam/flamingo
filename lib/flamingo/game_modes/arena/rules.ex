defmodule Flamingo.GameModes.Arena.Rules do
  @tick_rate 30
  @width 960
  @height 540
  @radius 14
  @speed 240
  @reload_inputs 8

  def tick_rate, do: @tick_rate
  def width, do: @width
  def height, do: @height
  def radius, do: @radius
  def reload_inputs, do: @reload_inputs

  def world,
    do: %{
      width: @width,
      height: @height,
      radius: @radius,
      speed: @speed,
      tick_rate: @tick_rate,
      reload: @reload_inputs
    }

  def move(player, {0, 0}), do: player

  def move(player, {x, y}) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)

    %{
      player
      | x: clamp(player.x + x * step, @radius, @width - @radius),
        y: clamp(player.y + y * step, @radius, @height - @radius)
    }
  end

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
