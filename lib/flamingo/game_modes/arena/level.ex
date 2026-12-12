defmodule Flamingo.GameModes.Arena.Level do
  alias Flamingo.GameModes.Arena.Geometry

  @id "twilight_tower"
  @path "priv/arena/levels/#{@id}.json"
  @catalog "priv/static/images/arena/catalog.json"
  @external_resource @path
  @external_resource @catalog
  @map @path |> File.read!() |> Jason.decode!()
  @props (@catalog |> File.read!() |> Jason.decode!())["props"]
  @pieces Geometry.pieces(@map, @props)
  @walls Enum.with_index(@pieces)
  @cells Map.new(@walls, fn {p, id} -> {id, Geometry.cells(p)} end)
  @starts for %{"kind" => "player", "at" => [x, y]} <- @map["markers"], do: %{x: x, y: y}
  @width Enum.max(Enum.map(@map["bounds"], &hd/1)) + 15
  @height Enum.max(Enum.map(@map["bounds"], &List.last/1)) + 15

  def id, do: @id
  def width, do: @width
  def height, do: @height
  def pieces, do: @pieces
  def floors, do: @map["floors"]

  def decals do
    for %{"sprite" => name} = decal <- @map["decals"],
        not Map.has_key?(@props[name], "hits"),
        do: Map.put(decal, "size", @props[name]["size"])
  end

  def spawns, do: @starts
  def cell_of(point), do: {floor(point.x / 30), floor(point.y / 30)}
  def centre({x, y}), do: %{x: x * 30 + 15, y: y * 30 + 15}

  def fresh, do: %{walls: @walls, blocked: blocked(@walls), broken: [], damage: %{}}

  defp blocked(walls) do
    for {_, id} <- walls, cell <- @cells[id], into: %{}, do: {cell, true}
  end

  def damage(state, impacts) do
    grouped = Enum.group_by(impacts, &elem(&1, 0), &elem(&1, 1))
    updated = Enum.reduce(grouped, state, &apply_hits/2)

    if updated.broken == state.broken,
      do: updated,
      else: %{updated | blocked: blocked(updated.walls)}
  end

  defp apply_hits({id, directions}, state) do
    previous = Map.get(state.damage, id, 0)
    hits = previous + length(directions)
    threshold = Enum.at(@pieces, id).hits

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
