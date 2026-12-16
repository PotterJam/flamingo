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
    charge: 3,
    catwalk: 4,
    ladder: 1,
    tube: 5,
    fan: 1,
    rubber: 3,
    laser: 1,
    crusher: 2,
    weld: 1
  }
  @safe [:beam, :spring, :belt, :lift, :catwalk, :ladder, :tube]
  @danger [:spikes, :pulse, :saw, :flamer, :trapdoor, :laser, :crusher]
  @modifiers [:ice, :vent, :glue, :crumble, :swing, :plate, :tripwire, :fan, :rubber]
  @tools [:remove, :charge, :weld]
  @open [:spikes, :pulse, :saw, :flamer, :tripwire]
  @wired [:trapdoor, :pulse, :flamer, :laser, :crusher]
  @turns [:fan, :laser]

  def box(count, round, stalled, pieces, level) do
    weights = if round <= 2, do: [7, 2, 1], else: [2, 5, 3]
    modifiers = if level.mulcher, do: [:panic | @modifiers], else: @modifiers

    pool =
      Enum.zip([@safe, @danger, modifiers], weights)
      |> Enum.flat_map(fn {kinds, weight} -> List.duplicate(kinds, weight) end)

    tools = if pieces == [], do: [], else: @tools
    pool = if stalled and tools != [], do: pool ++ List.duplicate(tools, 4), else: pool

    guaranteed =
      [:beam, Enum.random(@danger), Enum.random(@modifiers)] ++ Enum.take_random(tools, 1)

    size = max(count + 4, 8)

    crate =
      Stream.repeatedly(fn -> pool |> Enum.random() |> Enum.random() end)
      |> Enum.reduce_while(guaranteed, fn kind, crate ->
        cond do
          length(crate) >= size -> {:halt, crate}
          Enum.count(crate, &(&1 == kind)) >= 2 -> {:cont, crate}
          true -> {:cont, [kind | crate]}
        end
      end)

    crate
    |> Enum.shuffle()
    |> Enum.with_index(fn kind, slot -> %{slot: slot, kind: kind, w: @sizes[kind] * @grid} end)
  end

  def place(level, pieces, card, owner, x, y, vertical)
      when rem(x, @grid) == 0 and rem(y, @grid) == 0 do
    {w, h} =
      case card.kind do
        kind when kind in [:beam, :tube] and vertical -> {@grid, card.w}
        :charge -> {card.w, card.w}
        :tripwire -> {@grid, 2 * @grid}
        :ladder -> {@grid, 3 * @grid}
        :crusher -> {card.w, @grid}
        _ -> {card.w, @grid}
      end

    id = Enum.reduce(pieces, 0, &max(Map.get(&1, :id, 0), &2)) + 1
    piece = %{id: id, x: x, y: y, w: w, h: h, kind: card.kind, owner: owner}

    piece =
      if card.kind in @turns, do: Map.put(piece, :dir, if(vertical, do: -1, else: 1)), else: piece

    {targets, rest} = Enum.split_with(pieces, &overlap?(&1, piece))

    cond do
      not inside?(piece, level.build) ->
        :invalid

      card.kind not in @tools and Enum.any?(level.bases, &overlap?(&1, piece)) ->
        :invalid

      card.kind == :weld and targets != [] ->
        {:ok, Enum.map(targets, &%{&1 | kind: :beam}) ++ rest}

      card.kind in @tools and targets != [] ->
        {:ok, rest}

      card.kind in @tools or targets != [] ->
        :invalid

      true ->
        {:ok, [piece | pieces]}
    end
  end

  def place(_, _, _, _, _, _, _), do: :invalid

  def solids(level, pieces, t, fired) do
    Level.solids(level, t, fired) ++
      level.bases ++ Enum.flat_map(pieces, &solid(&1, t, fired))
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

  def hit(player, pieces, elapsed, fired \\ %{}, bases \\ []) do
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

        :laser ->
          (rem(elapsed, 75) >= 50 or active?(fired, p, elapsed, 30)) and
            overlap?(hurt, beam(p, pieces, bases))

        :crusher ->
          reach = crush(p, elapsed, fired)
          reach > 0 and overlap?(hurt, %{x: p.x + 4, y: p.y + 16 + reach, w: p.w - 8, h: 16})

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

  def beam(p, pieces, bases) do
    row = %{x: p.x - 320, y: p.y + 12, w: 672, h: 8}

    stops =
      (bases ++ Enum.reject(pieces, &(&1.kind in @open or &1.kind in [:ladder, :tube])))
      |> Enum.filter(&(&1 != p and overlap?(row, &1)))

    if p.dir > 0 do
      from = p.x + 32

      to =
        stops |> Enum.map(& &1.x) |> Enum.filter(&(&1 >= from)) |> Enum.min(fn -> from + 320 end)

      %{row | x: from, w: min(to, from + 320) - from}
    else
      to = p.x

      from =
        stops |> Enum.map(&(&1.x + &1.w)) |> Enum.filter(&(&1 <= to)) |> Enum.max(fn -> 0 end)

      from = max(from, to - 320)
      %{row | x: from, w: to - from}
    end
  end

  def crush(p, t, fired) do
    phase = rem(t, 90)

    cond do
      active?(fired, p, t, 30) -> 64
      phase in 60..65 -> ((phase - 59) * 64) |> div(6)
      phase in 66..74 -> 64
      phase in 75..89 -> div((90 - phase) * 64, 16)
      true -> 0
    end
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
