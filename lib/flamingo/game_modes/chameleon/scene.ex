defmodule Flamingo.GameModes.Chameleon.Scene do
  @moduledoc """
  Builds a round's island from a seed: every prop with its place, size, colours and
  footprint. Clients draw the props from this list and walk around their footprints,
  and the server hides AI flamingos beside them, so the layout lives in one place.

  The island is a disc of `radius/0` around the origin: grass in the middle, a sand
  ring around it, and the sea beyond, crossed by a pier.
  """

  @radius 22.0
  @grass 14.0

  @umbrellas [["#f472b6", "#fff7ed"], ["#60a5fa", "#fff7ed"], ["#facc15", "#fb923c"]]
  @towels [["#f472b6", "#fde68a"], ["#2dd4bf", "#fff7ed"], ["#c084fc", "#fbcfe8"]]
  @flowers [["#f472b6", "#4d9b4a"], ["#facc15", "#4d9b4a"], ["#fff7ed", "#4d9b4a"]]
  @statues [["#d6d3d1"], ["#a8a29e"], ["#fbbf24"], ["#5eead4"]]

  def radius, do: @radius

  @doc "The island for `seed`."
  def build(seed) do
    rng = :rand.seed_s(:exsss, seed)
    {props, _rng} = Enum.reduce(plan(), {[], rng}, &place/2)

    props =
      props
      |> Enum.reverse()
      |> Enum.with_index()
      |> Enum.map(fn {prop, i} -> Map.put(prop, :id, "p#{i}") end)

    %{map: "island", seed: seed, radius: @radius, grass: @grass, props: props}
  end

  defp plan do
    [
      {:cafe, 1},
      {:lighthouse, 1},
      {:pier, 1},
      {:hedge, 3},
      {:palm, 9},
      {:umbrella, 5},
      {:crates, 4},
      {:rock, 11},
      {:bush, 11},
      {:flowers, 8},
      {:bench, 3},
      {:table, 3},
      {:lamp, 4},
      {:barrel, 4},
      {:sandcastle, 1},
      {:statue, 2}
    ]
  end

  defp place({kind, count}, acc),
    do: Enum.reduce(1..count, acc, fn _, acc -> place_one(kind, acc) end)

  defp place_one(kind, {props, rng}) do
    attempt(kind, props, rng, 40)
  end

  defp attempt(_kind, props, rng, 0), do: {props, rng}

  defp attempt(kind, props, rng, tries) do
    {candidates, rng} = candidate(kind, props, rng)

    if Enum.all?(candidates, &fits?(&1, props)),
      do: {Enum.reverse(candidates) ++ props, rng},
      else: attempt(kind, props, rng, tries - 1)
  end

  defp fits?(%{r: r}, _props) when r == 0, do: true

  defp fits?(prop, props) do
    Enum.all?(props, fn other ->
      other.r == 0.0 or prop.y > 0 or other.y > 0 or
        dist(prop, other) >= prop.r + other.r + gap(prop, other)
    end)
  end

  defp gap(%{kind: "crate"}, %{kind: "crate"}), do: 0.0
  defp gap(_, _), do: 0.9

  defp dist(a, b), do: :math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2)

  defp candidate(:cafe, _props, rng) do
    {a, rng} = angle(rng)
    {x, z} = polar(a, 6.5)

    {[prop("cafe", x, z, snap(a + :math.pi()), 1.0, ["#fde2c8", "#f472b6", "#fff7ed"], 3.6, 3.4)],
     rng}
  end

  defp candidate(:lighthouse, _props, rng) do
    {a, rng} = angle(rng)
    {x, z} = polar(a, 17.5)
    {[prop("lighthouse", x, z, 0.0, 1.0, ["#ef4444", "#fff7ed"], 1.6, 9.0)], rng}
  end

  defp candidate(:pier, _props, rng) do
    {a, rng} = angle(rng)
    {x, z} = polar(a, 24.5)
    {[prop("pier", x, z, -a, 1.0, ["#b7793e", "#8a5a2b"], 0.0, 0.35)], rng}
  end

  defp candidate(:hedge, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @grass - 2.0)
    {rot, rng} = angle(rng)
    {[prop("hedge", x, z, rot, 1.0, ["#3f8f3f", "#2f6f33"], 1.6, 1.3)], rng}
  end

  defp candidate(:palm, _props, rng) do
    {{x, z}, rng} = spot(rng, 2.0, @radius - 2.5)
    {s, rng} = between(rng, 0.85, 1.25)
    {rot, rng} = angle(rng)
    {[prop("palm", x, z, rot, s, ["#a0703f", "#5fae4f", "#3f8f3f"], 0.4, 5.5 * s)], rng}
  end

  defp candidate(:umbrella, _props, rng) do
    {{x, z}, rng} = spot(rng, @grass + 1.0, @radius - 2.0)
    {colors, rng} = pick(@umbrellas, rng)
    {towel, rng} = pick(@towels, rng)
    {rot, rng} = angle(rng)
    {tx, tz} = {x + 1.4 * :math.cos(rot), z + 1.4 * :math.sin(rot)}

    {[
       prop("umbrella", x, z, rot, 1.0, colors, 0.2, 2.6),
       prop("towel", tx, tz, rot, 1.0, towel, 0.0, 0.02)
     ], rng}
  end

  defp candidate(:crates, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @radius - 3.0)
    {rot, rng} = angle(rng)
    {n, rng} = int(rng, 1, 3)
    {top, rng} = int(rng, 0, 2)
    {dx, dz} = {:math.cos(rot) * 1.05, :math.sin(rot) * 1.05}
    colors = ["#c08443", "#8a5a2b"]

    base =
      for i <- 0..(n - 1),
          do: prop("crate", x + dx * i, z + dz * i, rot, 1.0, colors, 0.55, 1.0)

    stacked =
      for i <- 0..(min(top, n) - 1)//1,
          do: %{prop("crate", x + dx * i, z + dz * i, rot + 0.3, 1.0, colors, 0.55, 1.0) | y: 1.0}

    {base ++ stacked, rng}
  end

  defp candidate(:rock, _props, rng) do
    {{x, z}, rng} = spot(rng, 4.0, @radius + 0.5)
    {s, rng} = between(rng, 0.7, 1.6)
    {rot, rng} = angle(rng)
    {[prop("rock", x, z, rot, s, ["#9ca3af", "#6b7280"], 0.8 * s, 1.0 * s)], rng}
  end

  defp candidate(:bush, _props, rng) do
    {{x, z}, rng} = spot(rng, 2.5, @radius - 3.0)
    {s, rng} = between(rng, 0.8, 1.3)
    {rot, rng} = angle(rng)
    {[%{prop("bush", x, z, rot, s, ["#4d9b4a", "#3a7d3a"], 0.0, 1.1 * s) | foot: 0.8 * s}], rng}
  end

  defp candidate(:flowers, _props, rng) do
    {{x, z}, rng} = spot(rng, 2.0, @grass)
    {colors, rng} = pick(@flowers, rng)
    {rot, rng} = angle(rng)
    {[prop("flowers", x, z, rot, 1.0, colors, 0.0, 0.4)], rng}
  end

  defp candidate(:bench, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @grass)
    {rot, rng} = angle(rng)
    {[prop("bench", x, z, rot, 1.0, ["#b7793e", "#374151"], 0.9, 0.9)], rng}
  end

  defp candidate(:table, props, rng) do
    cafe = Enum.find(props, &(&1.kind == "cafe"))
    {a, rng} = between(rng, -0.9, 0.9)
    {d, rng} = between(rng, 4.2, 6.0)
    out = :math.atan2(-cafe.z, -cafe.x) + a
    {x, z} = {cafe.x + d * :math.cos(out), cafe.z + d * :math.sin(out)}
    {[prop("table", x, z, 0.0, 1.0, ["#fff7ed", "#f472b6"], 0.6, 0.8)], rng}
  end

  defp candidate(:lamp, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @grass + 2.0)
    {[prop("lamp", x, z, 0.0, 1.0, ["#374151", "#fde68a"], 0.15, 3.0)], rng}
  end

  defp candidate(:barrel, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @radius - 2.0)
    {rot, rng} = angle(rng)
    {[prop("barrel", x, z, rot, 1.0, ["#9a6334", "#4b5563"], 0.45, 1.1)], rng}
  end

  defp candidate(:sandcastle, _props, rng) do
    {{x, z}, rng} = spot(rng, @grass + 1.5, @radius - 2.0)
    {rot, rng} = angle(rng)
    {[prop("sandcastle", x, z, rot, 1.0, ["#eccb8a", "#f472b6"], 0.8, 1.0)], rng}
  end

  defp candidate(:statue, _props, rng) do
    {{x, z}, rng} = spot(rng, 3.0, @radius - 2.0)
    {colors, rng} = pick(@statues, rng)
    {rot, rng} = angle(rng)
    {[prop("statue", x, z, rot, 1.0, colors, 0.45, 1.9)], rng}
  end

  defp prop(kind, x, z, rot, s, colors, r, h) do
    %{
      kind: kind,
      x: Float.round(x * 1.0, 2),
      z: Float.round(z * 1.0, 2),
      y: 0.0,
      rot: Float.round(rot * 1.0, 3),
      s: Float.round(s * 1.0, 2),
      c: colors,
      r: r * 1.0,
      h: h * 1.0,
      foot: r * 1.0
    }
  end

  @doc """
  A spot for an AI flamingo to hide in, with the pattern and pose that hide it there:
  beside a prop, painted its colours, or out on the grass or sand, painted like them.
  """
  def hiding_spot(scene, taken, rng) do
    {roll, rng} = :rand.uniform_s(rng)

    if roll < 0.2,
      do: ground_spot(scene, taken, rng, 20),
      else: prop_spot(scene, taken, rng, 20)
  end

  @hideouts ~w(bush rock crates crate palm umbrella hedge statue barrel lamp sandcastle cafe lighthouse)

  defp prop_spot(scene, taken, rng, 0), do: ground_spot(scene, taken, rng, 20)

  defp prop_spot(scene, taken, rng, tries) do
    props = Enum.filter(scene.props, &(&1.kind in @hideouts and &1.y == 0.0))
    {prop, rng} = pick(props, rng)
    {a, rng} = angle(rng)
    d = if prop.kind == "bush", do: 0.15, else: max(prop.foot, 0.6) + 0.45
    {x, z} = {prop.x + d * :math.cos(a), prop.z + d * :math.sin(a)}

    pose =
      case prop.kind do
        k when k in ~w(bush rock barrel sandcastle) -> "tuck"
        k when k in ~w(palm lamp umbrella lighthouse statue) -> "stand"
        _ -> "perch"
      end

    pattern =
      case prop.kind do
        "palm" -> ["#a0703f", "#7c5530"]
        "cafe" -> ["#fde2c8", "#f5d0b0"]
        _ -> prop.c
      end

    spot = %{pos: [r2(x), 0.0, r2(z)], yaw: r2(a + :math.pi()), pose: pose, pattern: pattern}

    if open?(scene, taken, x, z, prop.id),
      do: {spot, rng},
      else: prop_spot(scene, taken, rng, tries - 1)
  end

  defp ground_spot(scene, taken, rng, tries) do
    {{x, z}, rng} = spot(rng, 2.0, @radius - 1.5)
    {yaw, rng} = angle(rng)
    grass? = :math.sqrt(x * x + z * z) < @grass
    pattern = if grass?, do: ["#8bc56a", "#7ab45a"], else: ["#f3d9a4", "#e8c88a"]
    spot = %{pos: [r2(x), 0.0, r2(z)], yaw: r2(yaw), pose: "tuck", pattern: pattern}

    if open?(scene, taken, x, z, nil) or tries == 0,
      do: {spot, rng},
      else: ground_spot(scene, taken, rng, tries - 1)
  end

  defp open?(scene, taken, x, z, beside) do
    clear_of_props =
      Enum.all?(scene.props, fn p ->
        p.id == beside or p.r == 0.0 or p.y > 0 or
          :math.sqrt((p.x - x) ** 2 + (p.z - z) ** 2) > p.foot + 0.4
      end)

    clear_of_props and
      Enum.all?(taken, fn [tx, _, tz] -> :math.sqrt((tx - x) ** 2 + (tz - z) ** 2) > 1.6 end)
  end

  @doc "An open spot clear of props and of the `taken` positions, where a flamingo starts a round."
  def open_spot(scene, taken, rng), do: ground_spot(scene, taken, rng, 30)

  @doc "A random open point on the island, for a seeker to wander to."
  def wander_point(rng) do
    spot(rng, 0.0, @radius - 3.0)
  end

  @doc "Whether a flamingo may stand at x, z: on the island or on the pier."
  def walkable?(scene, x, z) do
    :math.sqrt(x * x + z * z) <= @radius + 0.6 or
      Enum.any?(scene.props, &(&1.kind == "pier" and on_pier?(&1, x, z)))
  end

  defp on_pier?(pier, x, z) do
    {dx, dz} = {x - pier.x, z - pier.z}
    {c, s} = {:math.cos(pier.rot), :math.sin(pier.rot)}
    {lx, lz} = {dx * c - dz * s, dx * s + dz * c}
    abs(lx) <= 6.0 and abs(lz) <= 1.4
  end

  defp spot(rng, min, max) do
    {a, rng} = angle(rng)
    {u, rng} = :rand.uniform_s(rng)
    r = :math.sqrt(min * min + u * (max * max - min * min))
    {polar(a, r), rng}
  end

  defp polar(a, r), do: {r * :math.cos(a), r * :math.sin(a)}

  defp angle(rng) do
    {u, rng} = :rand.uniform_s(rng)
    {u * 2 * :math.pi(), rng}
  end

  defp between(rng, lo, hi) do
    {u, rng} = :rand.uniform_s(rng)
    {lo + u * (hi - lo), rng}
  end

  defp int(rng, lo, hi) do
    {n, rng} = :rand.uniform_s(hi - lo + 1, rng)
    {lo + n - 1, rng}
  end

  defp pick(list, rng) do
    {n, rng} = :rand.uniform_s(length(list), rng)
    {Enum.at(list, n - 1), rng}
  end

  defp snap(a), do: Float.round(a / (:math.pi() / 2)) * (:math.pi() / 2)

  defp r2(v), do: Float.round(v * 1.0, 2)
end
