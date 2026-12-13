defmodule Flamingo.GameModes.Arena.Level do
  alias Flamingo.GameModes.Arena.Geometry

  @catalog "priv/static/images/arena/catalog.json"
  @external_resource @catalog
  @props (@catalog |> File.read!() |> Jason.decode!())["props"]
  @maps ~w(twilight_tower santas_grotto)

  def options, do: Enum.map(@maps, &{layout(&1).name, &1})
  def select(id) when id in @maps, do: id
  def select(_), do: hd(@maps)

  for id <- @maps do
    file = "priv/arena/levels/#{id}.json"
    @external_resource file
    map = file |> File.read!() |> Jason.decode!()
    pieces = Geometry.pieces(map, @props)

    decals =
      for %{"sprite" => name} = decal <- map["decals"],
          not Map.has_key?(@props[name], "hits"),
          do: Map.put(decal, "size", @props[name]["size"])

    layout = %{
      id: id,
      name: map["name"],
      width: Enum.max(Enum.map(map["bounds"], &hd/1)) + 15,
      height: Enum.max(Enum.map(map["bounds"], &List.last/1)) + 15,
      floors: map["floors"],
      decals: decals,
      pieces: pieces,
      cells: pieces |> Enum.with_index() |> Map.new(fn {p, i} -> {i, Geometry.cells(p)} end),
      pickups: for(%{"kind" => "pickup", "at" => [x, y]} <- map["markers"], do: %{x: x, y: y}),
      spawns: for(%{"kind" => "player", "at" => [x, y]} <- map["markers"], do: %{x: x, y: y})
    }

    def layout(unquote(id)), do: unquote(Macro.escape(layout))
  end

  def cell_of(point), do: {floor(point.x / 30), floor(point.y / 30)}
  def centre({x, y}), do: %{x: x * 30 + 15, y: y * 30 + 15}

  def fresh(id \\ hd(@maps)) do
    layout = layout(id)
    walls = Enum.with_index(layout.pieces)

    %{
      layout: layout,
      walls: walls,
      blocked: blocked(walls, layout.cells),
      broken: [],
      damage: %{}
    }
  end

  defp blocked(walls, cells) do
    for {_, id} <- walls, cell <- cells[id], into: %{}, do: {cell, true}
  end

  def damage(state, impacts) do
    grouped = Enum.group_by(impacts, &elem(&1, 0), &elem(&1, 1))
    updated = Enum.reduce(grouped, state, &apply_hits/2)

    if updated.broken == state.broken,
      do: updated,
      else: %{updated | blocked: blocked(updated.walls, state.layout.cells)}
  end

  defp apply_hits({id, directions}, state) do
    previous = Map.get(state.damage, id, 0)
    hits = previous + length(directions)
    threshold = Enum.at(state.layout.pieces, id).hits

    if hits < threshold do
      %{state | damage: Map.put(state.damage, id, hits)}
    else
      direction = Enum.at(directions, threshold - previous - 1)

      %{
        state
        | walls: List.keydelete(state.walls, id, 1),
          broken: [[id, direction] | state.broken],
          damage: Map.delete(state.damage, id)
      }
    end
  end
end
