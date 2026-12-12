defmodule Flamingo.GameModes.Arena.Spawns do
  alias Flamingo.GameModes.Arena.Rules

  def vacant(%{spawns: points} = layout, players) when map_size(players) < length(points) do
    diameter = 2 * Rules.radius()

    point =
      Enum.find(points, fn point ->
        Enum.all?(players, fn {_, p} ->
          not p.alive or (point.x - p.x) ** 2 + (point.y - p.y) ** 2 >= diameter ** 2
        end)
      end)

    if point, do: facing_centre(point, layout)
  end

  def vacant(_layout, _players), do: nil

  def at(%{spawns: spawns} = layout, index) do
    facing_centre(Enum.at(spawns, rem(index, length(spawns))), layout)
  end

  defp facing_centre(point, layout) do
    aim = :math.atan2(layout.height / 2 - point.y, layout.width / 2 - point.x)
    Map.put(point, :aim, aim)
  end
end
