defmodule ArenaEditor.Level do
  @art "priv/static/images/arena/catalog.json" |> File.read!() |> Jason.decode!()

  def check(body) do
    with {:ok, %{"version" => 1, "name" => name, "bounds" => bounds} = map}
         when is_binary(name) <- Jason.decode(body) do
      cond do
        String.trim(name) == "" ->
          "Give the map a name."

        not polygon?(bounds) ->
          "Bounds need at least three distinct corners and no crossing edges."

        not list?(map["walls"], &wall?/1) ->
          "Check wall endpoints, thickness and material."

        not list?(map["markers"], &marker?/1) ->
          "Check marker positions and weapon types."

        not Enum.any?(map["markers"], &(&1["kind"] == "player")) ->
          "Add at least one player start."

        not list?(map["floors"], &floor?/1) ->
          "Check floor textures and outlines for crossing edges."

        not list?(map["decals"], &prop?/1) ->
          "Check prop names, positions and angles."

        true ->
          :ok
      end
    else
      _ -> "Expected a version 1 Arena map."
    end
  end

  defp list?(items, valid?), do: is_list(items) and Enum.all?(items, valid?)

  defp point?([x, y]),
    do: is_number(x) and is_number(y) and abs(x) <= 1_000_000 and abs(y) <= 1_000_000

  defp point?(_), do: false

  defp wall?(%{"from" => a, "to" => b, "thickness" => width, "material" => material} = wall) do
    point?(a) and point?(b) and a != b and is_number(width) and width > 0 and width <= 600 and
      material in ~w(wood concrete glass) and is_boolean(Map.get(wall, "indestructible", false)) and
      is_boolean(Map.get(wall, "blocks_view", true))
  end

  defp wall?(_), do: false

  defp marker?(%{"kind" => "weapon", "weapon" => type, "at" => p}),
    do: type in ~w(shotgun grenade pistol) and point?(p)

  defp marker?(%{"kind" => kind, "at" => p}) when kind in ~w(player pickup), do: point?(p)
  defp marker?(_), do: false

  defp floor?(%{"texture" => texture, "points" => points}),
    do: texture in @art["floors"] and polygon?(points)

  defp floor?(_), do: false

  defp prop?(%{"sprite" => sprite, "at" => at, "angle" => angle}),
    do: Map.has_key?(@art["props"], sprite) and point?(at) and is_number(angle)

  defp prop?(_), do: false

  defp polygon?(points) when is_list(points) and length(points) >= 3 do
    if Enum.all?(points, &point?/1) do
      edges = Enum.zip(points, tl(points) ++ [hd(points)])

      Enum.all?(edges, fn {a, b} ->
        a != b and
          Enum.all?(edges, fn {c, d} ->
            cond do
              a == c and b == d -> true
              b == c -> not on_edge?(a, b, d) and not on_edge?(c, d, a)
              a == d -> true
              true -> not intersect?(a, b, c, d)
            end
          end)
      end) and Enum.uniq(points) == points
    else
      false
    end
  end

  defp polygon?(_), do: false
  defp side([x, y], [u, v], [a, b]), do: (u - x) * (b - y) - (v - y) * (a - x)

  defp on_edge?([x, y] = a, [u, v] = b, [s, t] = p) do
    side(a, b, p) == 0 and (s - x) * (s - u) <= 0 and (t - y) * (t - v) <= 0
  end

  defp intersect?(a, b, c, d) do
    (side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0) or
      on_edge?(a, b, c) or on_edge?(a, b, d)
  end
end
