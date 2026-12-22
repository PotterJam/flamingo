defmodule Flamingo.GameModes.Arena.Pickups do
  alias Flamingo.GameModes.Arena.{Geometry, Rules}

  @limit 2
  @cooldown 15..25
  @replacement 3..6
  @items [:grenade, :medkit, :shotgun]
  @drop_reach 16

  def fresh(spots) do
    ready = Map.new(spots, &{&1, 0})
    due = List.duplicate(0, min(@limit, map_size(ready)))
    stock(%{active: [], ready: ready, due: due, collected: []}, 0)
  end

  def step(pool, players, tick, paths \\ %{}) do
    active = pool.active
    pool = stock(%{pool | collected: []}, tick)

    Enum.reduce(pool.active, {pool, players}, fn item, {pool, players} ->
      paths = if item in active, do: paths, else: %{}
      {item, paths, pool} = release(item, paths, players, pool)

      case collector(item, players, paths) do
        nil ->
          {pool, players}

        {_, id, player} ->
          collected = %{player: id, kind: item.kind, x: item.x, y: item.y}

          pool = %{
            pool
            | active: List.delete(pool.active, item),
              collected: [collected | pool.collected]
          }

          {replace(pool, item, tick), Map.put(players, id, player)}
      end
    end)
  end

  defp replace(pool, %{ammo: _}, _tick), do: pool

  defp replace(pool, item, tick) do
    %{
      pool
      | ready: Map.put(pool.ready, Map.delete(item, :kind), after_seconds(tick, @cooldown)),
        due: Enum.sort([after_seconds(tick, @replacement) | pool.due])
    }
  end

  defp release(%{owner: id} = drop, paths, players, pool) do
    path =
      Map.get(paths, id, [])
      |> Enum.reverse()
      |> Enum.drop_while(&(Geometry.distance(&1, drop) <= @drop_reach))

    if path == [] && players[id] && Geometry.distance(players[id], drop) <= @drop_reach do
      {drop, paths, pool}
    else
      item = Map.delete(drop, :owner)

      active =
        Enum.map(pool.active, fn
          ^drop -> item
          other -> other
        end)

      {item, Map.put(paths, id, path), %{pool | active: active}}
    end
  end

  defp release(item, paths, _players, pool), do: {item, paths, pool}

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
    reach = if Map.has_key?(item, :ammo), do: @drop_reach, else: Rules.radius() + 12

    candidates =
      for {id, %{alive: true, stun: 0} = player} <- players,
          item[:owner] != id,
          updated = collect(item, player),
          point <- [player | Map.get(paths, id, [])],
          d = (point.x - item.x) ** 2 + (point.y - item.y) ** 2,
          d <= reach ** 2,
          collect(item, point),
          do: {d, id, updated}

    Enum.min(candidates, fn -> nil end)
  end

  def collect(%{kind: :grenade}, %{grenades: 0} = player), do: %{player | grenades: 1}
  def collect(%{kind: :grenade}, _player), do: nil

  def collect(%{kind: :shotgun, ammo: 0}, _player), do: nil
  def collect(%{kind: :shotgun}, %{weapon: :shotgun}), do: nil

  def collect(%{kind: :shotgun} = item, player) do
    ammo = Map.get(item, :ammo, Rules.shotgun().magazine)
    %{player | weapon: :shotgun, ammo: ammo, reloading: 0}
  end

  def collect(%{kind: :medkit}, player) do
    if player.health < Rules.max_health(), do: %{player | health: Rules.max_health()}
  end

  defp after_seconds(tick, range), do: tick + Enum.random(range) * Rules.tick_rate()
end
