defmodule Flamingo.GameModes.Arena.Spawns do
  alias Flamingo.GameModes.Arena.{Level, Rules}

  def at(index) do
    spawns = Level.spawns()
    facing(Enum.at(spawns, rem(index, length(spawns))))
  end

  def facing(point) do
    aim = :math.atan2(Rules.height() / 2 - point.y, Rules.width() / 2 - point.x)
    Map.put(point, :aim, aim)
  end
end
