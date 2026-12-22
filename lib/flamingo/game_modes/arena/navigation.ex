defmodule Flamingo.GameModes.Arena.Navigation do
  import Bitwise

  def grid(layout, walls) do
    columns = ceil(layout.width / 30)
    rows = ceil(layout.height / 30)
    stride = columns + 1
    row = (1 <<< columns) - 1

    floor =
      for y <- 0..(rows - 1), reduce: 0 do
        mask -> mask ||| row <<< (y * stride)
      end

    open =
      for {_, id} <- walls,
          {x, y} <- layout.cells[id],
          x >= 0 and x < columns and y >= 0,
          reduce: floor do
        mask -> mask &&& bnot(bit(x, y, stride))
      end

    %{stride: stride, open: open}
  end

  def field({x, y}, grid) do
    start = bit(x, y, grid.stride)
    spread(start, grid, [start])
  end

  defp spread(reached, %{stride: stride, open: open} = grid, layers) do
    horizontal = reached <<< 1 ||| reached >>> 1
    vertical = reached <<< stride ||| reached >>> stride
    next = reached ||| ((horizontal ||| vertical) &&& open)

    if next == reached,
      do: {stride, reached, Enum.reverse(layers)},
      else: spread(next, grid, [next | layers])
  end

  def reached?({x, y}, {stride, reached, _}),
    do: x < stride - 1 and (reached &&& bit(x, y, stride)) != 0

  def step({x, y}, {stride, reached, layers}) do
    options =
      for dx <- -1..1,
          dy <- -1..1,
          {dx, dy} != {0, 0},
          cell = bit(x + dx, y + dy, stride),
          (reached &&& cell) != 0,
          dx == 0 or dy == 0 or
            ((reached &&& bit(x + dx, y, stride)) != 0 and
               (reached &&& bit(x, y + dy, stride)) != 0),
          do: {cell, {x + dx, y + dy}}

    neighbours = Enum.reduce(options, 0, fn {cell, _}, mask -> mask ||| cell end)

    if closest = Enum.find(layers, &((&1 &&& neighbours) != 0)) do
      Enum.find_value(options, fn {cell, point} -> if (cell &&& closest) != 0, do: point end)
    end
  end

  defp bit(x, y, stride), do: 1 <<< (y * stride + x)
end
