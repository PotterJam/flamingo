defmodule Flamingo.GameModes.Spellslingers.Maps do
  use Flamingo.GameModes.Spellslingers.Rules

  @images_dir "priv/static/images/spellslingers"

  def dir, do: Application.app_dir(:flamingo, "priv/spellslingers/maps")
  def writable?, do: Application.get_env(:flamingo, :dev_routes, false)

  def all do
    files =
      case :persistent_term.get(__MODULE__, nil) do
        nil ->
          maps = load_all()
          :persistent_term.put(__MODULE__, maps)
          maps

        maps ->
          maps
      end

    files ++ :persistent_term.get({__MODULE__, :ideas}, [])
  end

  def put_ideas(maps) do
    key = {__MODULE__, :ideas}
    if :persistent_term.get(key, []) != maps, do: :persistent_term.put(key, maps)
    :ok
  end

  def get(id), do: Enum.find(all(), &(&1.id == id))

  defp load_all do
    Path.wildcard(Path.join(dir(), "*.json"))
    |> Enum.flat_map(fn path ->
      case path |> File.read!() |> Jason.decode!() |> from_json() do
        {:ok, map} -> [map]
        {:error, _} -> []
      end
    end)
    |> Enum.sort_by(& &1.name)
  end

  def from_json(%{"rows" => rows} = json) when is_list(rows),
    do: json |> Map.delete("rows") |> Map.put("terrain", rows_to_terrain(rows)) |> new()

  def from_json(%{"land" => runs} = json) when is_binary(runs),
    do: json |> Map.delete("land") |> Map.put("terrain", runs_to_terrain(runs)) |> new()

  def from_json(json), do: new(json)

  defp runs_to_terrain(runs) do
    terrain =
      for [count, c] <- Regex.scan(~r/(\d+)([#.])/, runs, capture: :all_but_first), into: <<>> do
        :binary.copy(if(c == "#", do: <<1>>, else: <<0>>), String.to_integer(count))
      end

    if byte_size(terrain) == @width * @height, do: terrain
  end

  defp new(json) do
    with {:ok, id} <- fetch_id(json["id"]),
         name when is_binary(name) and name != "" <- json["name"],
         terrain when byte_size(terrain) == @width * @height <- json["terrain"],
         {:ok, look} <- fetch_look(json),
         water when is_integer(water) and water in 20..(@height - 1)//1 <- json["water_level"] do
      {:ok,
       %{
         id: id,
         name: String.slice(name, 0, 40),
         terrain: terrain,
         water_level: water,
         spawns: points(json["spawns"]),
         crates: points(json["crates"]),
         look: look
       }}
    else
      {:error, reason} -> {:error, reason}
      _ -> {:error, :invalid_map}
    end
  end

  defp fetch_id(id) when is_binary(id) do
    if id =~ ~r/\A[a-z0-9_]{1,40}\z/, do: {:ok, id}, else: {:error, :invalid_id}
  end

  defp fetch_id(_), do: {:error, :invalid_id}

  defp fetch_look(json) do
    look = Map.get(json, "look", %{})

    with backdrop when is_binary(backdrop) <- look["backdrop"],
         texture when is_binary(texture) <- look["texture"],
         palette when is_binary(palette) <- look["palette"],
         true <- Enum.all?([backdrop, texture, palette], &(&1 =~ ~r/\A[a-z0-9_]{1,40}\z/)) do
      {:ok, %{backdrop: backdrop, texture: texture, palette: palette}}
    else
      _ -> {:error, :invalid_look}
    end
  end

  defp points(list) when is_list(list) do
    for [x, y] <- list,
        is_integer(x),
        is_integer(y),
        x in 0..(@width - 1),
        y in 1..(@height - 1),
        uniq: true,
        do: {x, y}
  end

  defp points(_), do: []

  def terrain_to_rows(terrain) do
    for <<row::binary-size(@width) <- terrain>>,
      do: for(<<cell <- row>>, into: "", do: if(cell == 1, do: "#", else: "."))
  end

  defp rows_to_terrain(rows) do
    if length(rows) == @height and Enum.all?(rows, &(is_binary(&1) and byte_size(&1) == @width)),
      do: for(row <- rows, <<c <- row>>, into: <<>>, do: if(c == ?#, do: <<1>>, else: <<0>>)),
      else: nil
  end

  def to_json(map) do
    %{
      id: map.id,
      name: map.name,
      look: map.look,
      water_level: map.water_level,
      spawns: Enum.map(map.spawns, &Tuple.to_list/1),
      crates: Enum.map(map.crates, &Tuple.to_list/1),
      rows: terrain_to_rows(map.terrain)
    }
  end

  defp encode_file(map) do
    json = to_json(map)

    fields =
      for key <- [:id, :name, :look, :water_level, :spawns, :crates] do
        ~s(  "#{key}": #{Jason.encode!(json[key])})
      end

    rows = Enum.map_join(json.rows, ",\n", &~s(    "#{&1}"))
    "{\n" <> Enum.join(fields, ",\n") <> ~s(,\n  "rows": [\n) <> rows <> "\n  ]\n}\n"
  end

  def save(map) do
    cond do
      not writable?() ->
        {:error, :read_only}

      map.id in Enum.map(Flamingo.GameModes.Spellslingers.Catalog.built_in_maps(), &elem(&1, 0)) ->
        {:error, :built_in_id}

      true ->
        File.mkdir_p!(dir())
        File.write!(Path.join(dir(), map.id <> ".json"), encode_file(map))
        :persistent_term.erase(__MODULE__)
        :ok
    end
  end

  def images do
    files = Path.wildcard(Path.join(Application.app_dir(:flamingo, @images_dir), "*.webp"))
    names = files |> Enum.map(&Path.basename(&1, ".webp")) |> Enum.sort()

    %{
      backdrops: for("bg_" <> name <- names, do: name),
      textures: for("tex_" <> name <- names, do: name)
    }
  end

  def save_image(kind, name, webp) when kind in [:backdrop, :texture] do
    prefix = if kind == :backdrop, do: "bg_", else: "tex_"

    cond do
      not writable?() ->
        {:error, :read_only}

      not (name =~ ~r/\A[a-z0-9_]{1,40}\z/) ->
        {:error, :invalid_name}

      not match?(<<"RIFF", _::binary-size(4), "WEBP", _::binary>>, webp) ->
        {:error, :not_webp}

      true ->
        File.write(
          Path.join(Application.app_dir(:flamingo, @images_dir), prefix <> name <> ".webp"),
          webp
        )
    end
  end
end
