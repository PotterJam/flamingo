defmodule Flamingo.GameModes.Arena.Pickups do
  alias Flamingo.GameModes.Arena.Rules

  @limit 2
  @cooldown 15..25
  @replacement 3..6
  @items [:grenade, :medkit]

  def fresh(spots) do
    ready = Map.new(spots, &{&1, 0})
    due = List.duplicate(0, min(@limit, map_size(ready)))
    stock(%{active: [], ready: ready, due: due}, 0)
  end

  def step(pool, players, tick, paths \\ %{}) do
    active = pool.active
    pool = stock(pool, tick)

    Enum.reduce(pool.active, {pool, players}, fn item, {pool, players} ->
      paths = if item in active, do: paths, else: %{}

      case collector(item, players, paths) do
        nil ->
          {pool, players}

        {_, id, player} ->
          pool = %{
            active: List.delete(pool.active, item),
            ready: Map.put(pool.ready, Map.delete(item, :kind), after_seconds(tick, @cooldown)),
            due: Enum.sort([after_seconds(tick, @replacement) | pool.due])
          }

          {pool, Map.put(players, id, player)}
      end
    end)
  end

  defp stock(%{due: []} = pool, _tick), do: pool
  defp stock(%{due: [next | _]} = pool, tick) when next > tick, do: pool

  defp stock(pool, tick) do
    {due, later} = Enum.split_with(pool.due, &(&1 <= tick))
    eligible = for {spot, at} <- pool.ready, at <= tick, do: spot
    spots = Enum.take_random(eligible, length(due))
    items = for spot <- spots, do: Map.put(spot, :kind, Enum.random(@items))

    %{
      pool
      | active: items ++ pool.active,
        ready: Map.drop(pool.ready, spots),
        due: Enum.drop(due, length(spots)) ++ later
    }
  end

  defp collector(item, players, paths) do
    candidates =
      for {id, %{alive: true} = player} <- players,
          updated = collect(item.kind, player),
          point <- [player | Map.get(paths, id, [])],
          d = (point.x - item.x) ** 2 + (point.y - item.y) ** 2,
          d <= (Rules.radius() + 12) ** 2,
          collect(item.kind, point),
          do: {d, id, updated}

    Enum.min(candidates, fn -> nil end)
  end

  def collect(:grenade, %{grenades: 0} = player), do: %{player | grenades: 1}
  def collect(:grenade, _player), do: nil

  def collect(:medkit, player) do
    if player.health < Rules.max_health(), do: %{player | health: Rules.max_health()}
  end

  defp after_seconds(tick, range), do: tick + Enum.random(range) * Rules.tick_rate()
end
