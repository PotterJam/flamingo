defmodule Flamingo.GameModes.Arena.Level do
  alias Flamingo.GameModes.Arena.{Geometry, Navigation}

  @catalog "priv/static/images/arena/catalog.json"
  @external_resource @catalog
  @props (@catalog |> File.read!() |> Jason.decode!())["props"]
  @maps [{"twilight_tower", 8}, {"santas_grotto", 16}]
  @ids Enum.map(@maps, &elem(&1, 0))

  def options, do: Enum.map(@ids, &{layout(&1).name, &1})
  def select(id) when id in @ids, do: id
  def select(_), do: hd(@ids)

  for {id, limit} <- @maps do
    file = "priv/arena/levels/#{id}.json"
    @external_resource file
    map = file |> File.read!() |> Jason.decode!()
    pieces = Geometry.pieces(map, @props)
    spawns = for %{"kind" => "player", "at" => [x, y]} <- map["markers"], do: %{x: x, y: y}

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
      spawns: spawns,
      capacity: min(limit, length(spawns))
    }

    def layout(unquote(id)), do: unquote(Macro.escape(layout))
  end

  def cell_of(point), do: {floor(point.x / 30), floor(point.y / 30)}
  def centre({x, y}), do: %{x: x * 30 + 15, y: y * 30 + 15}

  def fresh(id \\ hd(@ids)) do
    layout = layout(id)
    walls = Enum.with_index(layout.pieces)

    %{
      layout: layout,
      walls: walls,
      grid: Navigation.grid(layout, walls),
      broken: [],
      damage: %{}
    }
  end

  def damage(state, impacts) do
    grouped = Enum.group_by(impacts, &elem(&1, 0), &elem(&1, 1))
    updated = Enum.reduce(grouped, state, &apply_hits/2)

    if updated.broken == state.broken,
      do: updated,
      else: %{updated | grid: Navigation.grid(state.layout, updated.walls)}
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
