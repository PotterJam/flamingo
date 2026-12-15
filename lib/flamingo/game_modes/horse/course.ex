defmodule Flamingo.GameModes.Horse.Course do
  alias Flamingo.GameModes.Horse.Level

  @grid 32
  @sizes %{
    beam: 6,
    spring: 2,
    belt: 4,
    lift: 2,
    spikes: 2,
    pulse: 3,
    saw: 4,
    flamer: 1,
    trapdoor: 3,
    ice: 4,
    vent: 2,
    glue: 3,
    crumble: 3,
    swing: 1,
    plate: 2,
    tripwire: 1,
    panic: 1,
    remove: 1,
    charge: 3
  }
  @safe [:beam, :spring, :belt, :lift]
  @danger [:spikes, :pulse, :saw, :flamer, :trapdoor]
  @modifiers [:ice, :vent, :glue, :crumble, :swing, :plate, :tripwire]
  @tools [:remove, :charge]
  @open [:spikes, :pulse, :saw, :flamer, :tripwire]
  @wired [:trapdoor, :pulse, :flamer]

  def bases(level \\ :station), do: Level.get(level).bases

  def box(count, round, stalled, pieces, level \\ :station) do
    weights = if round <= 2, do: [7, 2, 1], else: [2, 5, 3]
    modifiers = if level == :tower, do: [:panic | @modifiers], else: @modifiers

    pool =
      Enum.zip([@safe, @danger, modifiers], weights)
      |> Enum.flat_map(fn {kinds, weight} -> List.duplicate(kinds, weight) end)

    tools = if pieces == [], do: [], else: @tools
    pool = if stalled and tools != [], do: pool ++ List.duplicate(tools, 4), else: pool
    guaranteed = [:beam, Enum.random(@danger)] ++ Enum.take_random(tools, 1)

    extras =
      for _ <- 1..(max(count + 3, 6) - length(guaranteed)),
          do: pool |> Enum.random() |> Enum.random()

    (guaranteed ++ extras)
    |> Enum.shuffle()
    |> Enum.with_index(fn kind, slot -> %{slot: slot, kind: kind, w: @sizes[kind] * @grid} end)
  end

  def place(level, pieces, card, owner, x, y, vertical)
      when rem(x, @grid) == 0 and rem(y, @grid) == 0 do
    {w, h} =
      case card.kind do
        :beam when vertical -> {@grid, card.w}
        :charge -> {card.w, card.w}
        :tripwire -> {@grid, 2 * @grid}
        _ -> {card.w, @grid}
      end

    zone = Level.get(level)
    id = Enum.reduce(pieces, 0, &max(Map.get(&1, :id, 0), &2)) + 1
    piece = %{id: id, x: x, y: y, w: w, h: h, kind: card.kind, owner: owner}
    {targets, rest} = Enum.split_with(pieces, &overlap?(&1, piece))

    cond do
      not inside?(piece, zone.build) -> :invalid
      card.kind not in @tools and Enum.any?(zone.bases, &overlap?(&1, piece)) -> :invalid
      card.kind in @tools and targets != [] -> {:ok, rest}
      card.kind in @tools or targets != [] -> :invalid
      true -> {:ok, [piece | pieces]}
    end
  end

  def place(_, _, _, _, _, _, _), do: :invalid

  def solids(level, pieces, t, fired) do
    Level.solids(Level.get(level), t, fired) ++
      Level.get(level).bases ++ Enum.flat_map(pieces, &solid(&1, t, fired))
  end

  defp solid(%{kind: kind}, _, _) when kind in @open, do: []
  defp solid(%{kind: :lift} = p, t, _), do: [%{p | y: p.y - lift(t)}]
  defp solid(%{kind: :swing} = p, t, _), do: [p, Level.ball(p.x + 16, p.y + 32, 64, 60, 1.2, t)]

  defp solid(%{kind: :trapdoor} = p, t, fired),
    do: if(active?(fired, p, t, 45), do: [], else: [p])

  defp solid(%{kind: :crumble} = p, t, fired) do
    case fired[key(p)] do
      nil -> [p]
      at -> if t >= at + 18, do: [], else: [p]
    end
  end

  defp solid(p, _, _), do: [p]

  def lift(t) do
    phase = rem(t, 120)
    if phase < 60, do: div(phase * 32, 15), else: div((120 - phase) * 32, 15)
  end

  def hit(player, pieces, elapsed, fired \\ %{}) do
    hurt = %{x: player.x + 4, y: player.y + 4, w: 16, h: 24}

    Enum.find(pieces, fn p ->
      case p.kind do
        :spikes ->
          overlap?(hurt, %{p | x: p.x + 3, w: p.w - 6, y: p.y + 6, h: 26})

        :pulse ->
          (rem(elapsed, 90) >= 60 or active?(fired, p, elapsed, 30)) and overlap?(hurt, p)

        :saw ->
          overlap?(hurt, %{x: p.x + saw(p.w, elapsed) + 4, y: p.y + 4, w: 24, h: 24})

        :flamer ->
          (rem(elapsed, 120) >= 90 or active?(fired, p, elapsed, 30)) and
            overlap?(hurt, %{x: p.x + 6, y: p.y - 96, w: 20, h: 112})

        _ ->
          false
      end
    end)
  end

  def sense(pieces, fired, p, t) do
    box = %{x: p.x, y: p.y, w: 24, h: 32}

    Enum.reduce(pieces, fired, fn s, fired ->
      case s.kind do
        :plate ->
          if stands?(p, s),
            do: fired |> Map.put(key(s), t) |> fire(target(pieces, s), t),
            else: fired

        :tripwire ->
          if overlap?(box, s) and not active?(fired, s, t, 30),
            do: fired |> Map.put(key(s), t) |> fire(target(pieces, s), t + 12),
            else: fired

        :crumble ->
          if stands?(p, s), do: Map.put_new(fired, key(s), t), else: fired

        :panic ->
          if stands?(p, s), do: Map.put_new(fired, "panic", t), else: fired

        _ ->
          fired
      end
    end)
  end

  def target(pieces, sensor) do
    pieces
    |> Enum.filter(&(&1.kind in @wired))
    |> Enum.min_by(&{distance(&1, sensor), &1.id}, fn -> nil end)
  end

  defp fire(fired, nil, _), do: fired

  defp fire(fired, target, t) do
    at = fired[key(target)]
    if at != nil and at <= t and t < at + 45, do: fired, else: Map.put(fired, key(target), t)
  end

  defp distance(a, b) do
    dx = a.x * 2 + a.w - b.x * 2 - b.w
    dy = a.y * 2 + a.h - b.y * 2 - b.h
    dx * dx + dy * dy
  end

  defp stands?(p, s), do: p.grounded and p.y + 32 == s.y and p.x < s.x + s.w and p.x + 24 > s.x

  defp active?(fired, p, t, span) do
    at = fired[key(p)]
    at != nil and t >= at and t < at + span
  end

  defp key(p), do: to_string(Map.get(p, :id))

  defp inside?(a, b),
    do: a.x >= b.x and a.y >= b.y and a.x + a.w <= b.x + b.w and a.y + a.h <= b.y + b.h

  defp saw(w, elapsed) do
    travel = w - 32
    t = rem(elapsed * 4, 2 * travel)
    if t <= travel, do: t, else: 2 * travel - t
  end

  def overlap?(a, b), do: Level.overlap?(a, b)
end
