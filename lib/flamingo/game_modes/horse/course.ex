defmodule Flamingo.GameModes.Horse.Course do
  @grid 32
  @sizes %{
    beam: 6,
    spring: 2,
    belt: 4,
    spikes: 2,
    pulse: 3,
    saw: 4,
    ice: 4,
    vent: 2,
    glue: 3,
    remove: 1,
    charge: 3
  }
  @safe [:beam, :spring, :belt]
  @danger [:spikes, :pulse, :saw]
  @modifiers [:ice, :vent, :glue]
  @tools [:remove, :charge]

  def bases do
    for x <- [0, 768], do: %{kind: :base, x: x, y: 320, w: 192, h: 128}
  end

  def box(count, round, stalled, pieces) do
    weights = if round <= 2, do: [7, 2, 1], else: [2, 5, 3]

    pool =
      Enum.zip([@safe, @danger, @modifiers], weights)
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

  def place(pieces, card, owner, x, y, vertical)
      when rem(x, @grid) == 0 and rem(y, @grid) == 0 do
    {w, h} =
      case card.kind do
        :beam when vertical -> {@grid, card.w}
        :charge -> {card.w, card.w}
        _ -> {card.w, @grid}
      end

    piece = %{x: x, y: y, w: w, h: h, kind: card.kind, owner: owner}
    {targets, rest} = Enum.split_with(pieces, &overlap?(&1, piece))

    cond do
      x < 256 or x + w > 704 or y < 32 or y + h > 416 -> :invalid
      card.kind in @tools and targets != [] -> {:ok, rest}
      card.kind in @tools or targets != [] -> :invalid
      true -> {:ok, [piece | pieces]}
    end
  end

  def place(_, _, _, _, _, _), do: :invalid

  def solids(pieces), do: bases() ++ Enum.reject(pieces, &(&1.kind in @danger))

  def hit(player, pieces, elapsed) do
    hurt = %{x: player.x + 4, y: player.y + 4, w: 16, h: 24}

    Enum.find(pieces, fn p ->
      case p.kind do
        :spikes -> overlap?(hurt, %{p | x: p.x + 3, w: p.w - 6, y: p.y + 6, h: 26})
        :pulse -> rem(elapsed, 90) >= 60 and overlap?(hurt, p)
        :saw -> overlap?(hurt, %{x: p.x + saw(p.w, elapsed) + 4, y: p.y + 4, w: 24, h: 24})
        _ -> false
      end
    end)
  end

  defp saw(w, elapsed) do
    travel = w - 32
    t = rem(elapsed * 4, 2 * travel)
    if t <= travel, do: t, else: 2 * travel - t
  end

  def overlap?(a, b),
    do: a.x < b.x + b.w and a.x + a.w > b.x and a.y < b.y + b.h and a.y + a.h > b.y
end
