defmodule Flamingo.GameModes.Arena.Pings do
  alias Flamingo.GameModes.Arena.{Level, Navigation, Rules}
  import Flamingo.GameModes.Arena.Geometry, only: [distance: 2]

  @overtime 90 * Rules.tick_rate()
  @opening 30 * Rules.tick_rate()
  @ramp 60 * Rules.tick_rate()

  @warmup 15 * Rules.tick_rate()

  @interval {8 * Rules.tick_rate(), 1.5 * Rules.tick_rate()}
  @irregularity {0.6, 0.1}
  @spread {420, 60}

  def fresh, do: %{clock: 0, total: 0, since: nil, due: %{}, sent: []}

  def step(pings, players, level) do
    clock = pings.clock + 1
    total = max(pings.total, map_size(players))
    living = Map.filter(players, fn {_, p} -> p.alive end)
    late = late?(clock, map_size(living), total)

    pings = %{
      pings
      | clock: clock,
        total: total,
        since: pings.since || if(late, do: clock),
        sent: []
    }

    if pings.since, do: send_due(pings, living, level), else: pings
  end

  def stage(%{since: since}, _players) when since != nil, do: :late

  def stage(%{clock: clock, total: total}, players) do
    living = Enum.count(players, fn {_, p} -> p.alive end)
    if clock >= @warmup or living < total, do: :middle, else: :opening
  end

  defp late?(clock, living, total),
    do: clock >= @overtime or (clock >= @opening and living <= max(2, div(total, 4)))

  defp send_due(pings, living, level) do
    pressure = min(1, (pings.clock - pings.since) / @ramp)

    due =
      Map.new(living, fn {id, _} ->
        {id, pings.due[id] || pings.clock + Enum.random(1..elem(@interval, 0))}
      end)

    ready = for {id, at} <- due, at <= pings.clock, do: id
    next = Map.new(ready, &{&1, pings.clock + wait(pressure)})

    spread = ramp(@spread, pressure)
    sent = for id <- ready, do: Map.put(nearby(living[id], level, spread), :player, id)

    %{pings | due: Map.merge(due, next), sent: sent}
  end

  defp wait(pressure) do
    variation = 1 + (2 * :rand.uniform() - 1) * ramp(@irregularity, pressure)
    round(ramp(@interval, pressure) * variation)
  end

  defp nearby(player, level, spread) do
    {column, row} = cell = Level.cell_of(player)
    main = Level.cell_of(hd(level.layout.spawns))
    floors = for start <- [cell, main], do: Navigation.field(start, level.grid)
    reach = ceil(spread / 30)

    points =
      for x <- (column - reach)..(column + reach),
          y <- (row - reach)..(row + reach),
          x >= 0 and y >= 0 and Enum.any?(floors, &Navigation.reached?({x, y}, &1)),
          do: Level.centre({x, y})

    Enum.random(Enum.filter(points, &(distance(&1, player) <= spread)))
  end

  defp ramp({from, to}, pressure), do: from + (to - from) * pressure
end
