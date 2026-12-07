defmodule Flamingo.GameModes.Arena.Spawns do
  alias Flamingo.GameModes.Arena.{Rules, Shots}

  @ring 180
  @count 8

  def at(index) do
    angle = 2 * :math.pi() * rem(index, @count) / @count

    %{
      x: Rules.width() / 2 + @ring * :math.cos(angle),
      y: Rules.height() / 2 + @ring * :math.sin(angle),
      aim: angle + :math.pi()
    }
  end

  def respawn(players, tick) do
    alive = for {_, %{dead_until: nil} = p} <- players, do: p

    Map.new(players, fn
      {id, %{dead_until: until} = player} when is_integer(until) and until <= tick ->
        point =
          0..(@count - 1)
          |> Enum.map(&at/1)
          |> Enum.max_by(fn s ->
            Enum.min(Enum.map(alive, &((&1.x - s.x) ** 2 + (&1.y - s.y) ** 2)), fn -> 0 end)
          end)

        {id,
         player
         |> Map.merge(point)
         |> Map.merge(Shots.loaded())
         |> Map.merge(%{health: Rules.max_health(), dead_until: nil})}

      entry ->
        entry
    end)
  end
end
