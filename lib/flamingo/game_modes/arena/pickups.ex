defmodule Flamingo.GameModes.Arena.Pickups do
  alias Flamingo.GameModes.Arena.{Geometry, Rules, Strikes}

  @cooldown 15..25
  @replacement 3..6
  @lifetime 20 * Rules.tick_rate()
  @clearance 300
  @sight 700
  @drop_reach 16
  @held %{
    pistol: Rules.pistol().magazine,
    shotgun: Rules.shotgun().magazine,
    bat: Rules.bat().magazine
  }

  @mix %{
    opening: [pistol: 6, bat: 2, grenade: 2],
    middle: [pistol: 3, bat: 2, grenade: 3, shotgun: 2],
    late: [pistol: 4, bat: 3, grenade: 5, shotgun: 8]
  }

  def fresh(spots, players, bullets \\ Rules.pistol().magazine) do
    %{
      held: if(bullets == :infinite, do: %{@held | pistol: :infinite}, else: @held),
      active: [],
      ready: Map.new(spots, &{&1, 0}),
      due: List.duplicate({0, :weapon}, wanted(:weapon, living(players))),
      collected: []
    }
  end

  def step(pool, players, level, stage, tick, paths \\ %{}) do
    active = pool.active
    living = living(players)

    pool =
      %{pool | collected: []}
      |> expire(living, level, tick)
      |> restock(living, tick)
      |> stock(living, level, stage, tick)

    Enum.reduce(pool.active, {pool, players}, fn item, {pool, players} ->
      paths = if item in active, do: paths, else: %{}
      {item, paths, pool} = release(item, paths, players, pool)

      case collector(item, players, paths, pool.held) do
        nil ->
          {pool, players}

        {_, id, player} ->
          collected = %{player: id, kind: item.kind, x: item.x, y: item.y}
          pool = %{remove(pool, item, tick) | collected: [collected | pool.collected]}
          {pool, Map.put(players, id, player)}
      end
    end)
  end

  defp living(players), do: for({_, %{alive: true} = player} <- players, do: player)

  defp wanted(:weapon, living) when length(living) <= 2, do: 3
  defp wanted(:weapon, living) when length(living) <= 5, do: 4
  defp wanted(:weapon, _living), do: 5

  defp wanted(:medkit, living),
    do: if(Enum.any?(living, &(&1.health < Rules.max_health())), do: 1, else: 0)

  defp class(%{kind: :medkit}), do: :medkit
  defp class(_item), do: :weapon

  defp remove(pool, item, tick) do
    pool = %{pool | active: List.delete(pool.active, item)}

    if Map.has_key?(item, :ammo),
      do: pool,
      else: put_in(pool.ready[Map.take(item, [:x, :y])], after_seconds(tick, @cooldown))
  end

  defp expire(pool, living, level, tick) do
    pool.active
    |> Enum.filter(&(&1[:expires] <= tick and not watched?(&1, living, level)))
    |> Enum.reduce(pool, &remove(&2, &1, tick))
  end

  defp restock(pool, living, tick) do
    out = for item <- pool.active, not Map.has_key?(item, :ammo), do: class(item)

    due =
      Enum.flat_map([:medkit, :weapon], fn class ->
        short = max(wanted(class, living) - Enum.count(out, &(&1 == class)), 0)
        waiting = for {_, ^class} = due <- pool.due, do: due

        missing =
          for _ <- 1..(short - length(waiting))//1,
              do: {after_seconds(tick, @replacement), class}

        Enum.take(waiting ++ missing, short)
      end)

    %{pool | due: due}
  end

  defp stock(pool, living, level, stage, tick) do
    {due, later} = Enum.split_with(pool.due, fn {at, _} -> at <= tick end)

    if due == [] do
      %{pool | due: later}
    else
      spots =
        for({spot, at} <- pool.ready, at <= tick, hidden?(spot, living, level), do: spot)
        |> Enum.take_random(length(due))

      items =
        for {spot, {_, class}} <- Enum.zip(spots, due),
            do: Map.merge(spot, %{kind: kind(class, stage, pool.held), expires: tick + @lifetime})

      %{
        pool
        | active: items ++ pool.active,
          ready: Map.drop(pool.ready, spots),
          due: Enum.drop(due, length(spots)) ++ later
      }
    end
  end

  defp kind(:medkit, _stage, _held), do: :medkit

  defp kind(:weapon, stage, held) do
    mix =
      if held.pistol == :infinite, do: Keyword.delete(@mix[stage], :bat), else: @mix[stage]

    mix
    |> Enum.flat_map(fn {kind, share} -> List.duplicate(kind, share) end)
    |> Enum.random()
  end

  defp hidden?(spot, living, level) do
    Enum.all?(living, &(Geometry.distance(&1, spot) >= @clearance)) and
      not watched?(spot, living, level)
  end

  defp watched?(spot, living, level) do
    Enum.any?(living, fn player ->
      (Geometry.distance(player, spot) <= @sight or Rules.in_view?(player, spot, level.layout)) and
        Rules.sees?(player, spot, level.walls)
    end)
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

  defp collector(item, players, paths, held) do
    reach = if Map.has_key?(item, :ammo), do: @drop_reach, else: Rules.radius() + 12

    candidates =
      for {id, %{alive: true, stun: 0} = player} <- players,
          item[:owner] != id,
          updated = collect(item, player, held),
          point <- [player | Map.get(paths, id, [])],
          d = (point.x - item.x) ** 2 + (point.y - item.y) ** 2,
          d <= reach ** 2,
          collect(item, point, held),
          do: {d, id, updated}

    Enum.min(candidates, fn -> nil end)
  end

  def collect(%{kind: :grenade}, %{grenades: 0} = player, _held), do: %{player | grenades: 1}
  def collect(%{kind: :grenade}, _player, _held), do: nil

  def collect(%{ammo: 0}, _player, _held), do: nil

  def collect(%{kind: kind} = item, player, held) when is_map_key(held, kind) do
    if player.ammo == 0 do
      player
      |> Map.merge(%{weapon: kind, ammo: Map.get(item, :ammo, held[kind]), cooldown: 0})
      |> Map.merge(Strikes.rested())
    end
  end

  def collect(%{kind: :medkit}, player, _held) do
    if player.health < Rules.max_health(), do: %{player | health: Rules.max_health()}
  end

  defp after_seconds(tick, range), do: tick + Enum.random(range) * Rules.tick_rate()
end
