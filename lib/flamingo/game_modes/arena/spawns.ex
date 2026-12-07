defmodule Flamingo.GameModes.Arena.Spawns do
  alias Flamingo.GameModes.Arena.{Level, Rules, Shots}

  def at(index) do
    spawns = Level.spawns()
    facing(Enum.at(spawns, rem(index, length(spawns))))
  end

  def respawn(players, tick, homes) do
    alive = for {_, %{dead_until: nil} = p} <- players, do: p

    Map.new(players, fn
      {id, %{dead_until: until} = player} when is_integer(until) and until <= tick ->
        point = Map.get_lazy(homes, id, fn -> furthest(alive) end)

        {id,
         player
         |> Map.merge(point)
         |> Map.merge(Shots.loaded())
         |> Map.merge(%{health: Rules.max_health(), dead_until: nil})}

      entry ->
        entry
    end)
  end

  def facing(point) do
    aim = :math.atan2(Rules.height() / 2 - point.y, Rules.width() / 2 - point.x)
    Map.put(point, :aim, aim)
  end

  defp furthest(alive) do
    Level.spawns()
    |> Enum.max_by(fn s ->
      Enum.min(Enum.map(alive, &((&1.x - s.x) ** 2 + (&1.y - s.y) ** 2)), fn -> 0 end)
    end)
    |> facing()
  end
end
