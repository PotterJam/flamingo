defmodule Flamingo.GameModes.Arena.Geometry do
  @far 1.0e9

  def pieces(%{"version" => 1, "bounds" => bounds, "walls" => walls, "decals" => decals}, props) do
    segments = Enum.zip(bounds, tl(bounds) ++ [hd(bounds)])
    winding = Enum.sum(for {[x, y], [u, v]} <- segments, do: x * v - y * u)

    edges =
      for {a, b} <- segments do
        [piece] =
          split(%{
            "from" => a,
            "to" => b,
            "material" => "concrete",
            "thickness" => 30,
            "indestructible" => true
          })

        Map.put(piece, :inward, if(winding > 0, do: 1, else: -1))
      end

    furniture =
      for %{"sprite" => sprite, "at" => [x, y], "angle" => angle} <- decals,
          %{"size" => [w, h], "hits" => hits} = prop <- [Map.fetch!(props, sprite)] do
        radians = angle * :math.pi() / 180

        %{
          x: x,
          y: y,
          w: w,
          h: h,
          c: :math.cos(radians),
          s: :math.sin(radians),
          sprite: sprite,
          material: Map.get(prop, "material", sprite),
          blocks_view: prop["blocks_view"] == true,
          hits: hits
        }
      end

    edges ++ Enum.flat_map(walls, &split/1) ++ furniture
  end

  defp split(%{"from" => [x, y], "to" => [u, v], "material" => material, "thickness" => h} = wall) do
    length = :math.sqrt((u - x) ** 2 + (v - y) ** 2)
    fixed = wall["indestructible"] == true or material == "concrete"
    count = if fixed, do: 1, else: max(1, round(length / 30))
    hits = unless fixed, do: if(material == "wood", do: 2, else: 1)

    for i <- 0..(count - 1) do
      t = (i + 0.5) / count

      %{
        x: x + (u - x) * t,
        y: y + (v - y) * t,
        w: length / count,
        h: h,
        c: (u - x) / length,
        s: (v - y) / length,
        material: material,
        blocks_view: material != "glass" and wall["blocks_view"] != false,
        hits: hits
      }
    end
  end

  def push(at, p, radius)
      when abs(at.x - p.x) > (p.w + p.h) / 2 + radius or
             abs(at.y - p.y) > (p.w + p.h) / 2 + radius,
      do: at

  def push(at, p, radius) do
    {x, y} = local(at, p)
    dx = x - max(-p.w / 2, min(x, p.w / 2))
    dy = y - max(-p.h / 2, min(y, p.h / 2))
    d2 = dx * dx + dy * dy

    if d2 > 0 and d2 < radius * radius do
      k = radius / :math.sqrt(d2) - 1
      %{at | x: at.x + (dx * p.c - dy * p.s) * k, y: at.y + (dx * p.s + dy * p.c) * k}
    else
      at
    end
  end

  def nearest(at, p) do
    {x, y} = local(at, p)
    x = max(-p.w / 2, min(x, p.w / 2))
    y = max(-p.h / 2, min(y, p.h / 2))
    %{x: p.x + x * p.c - y * p.s, y: p.y + x * p.s + y * p.c}
  end

  def separation(at, p) do
    {x, y} = local(at, p)
    :math.sqrt(max(abs(x) - p.w / 2, 0) ** 2 + max(abs(y) - p.h / 2, 0) ** 2)
  end

  def first_contact(from, dx, dy, walls, radius) do
    Enum.reduce(walls, nil, fn {p, _}, first ->
      case contact(from, dx, dy, p, radius) do
        nil -> first
        hit when is_nil(first) or hit < first -> hit
        _ -> first
      end
    end)
  end

  def contact(from, dx, dy, p, radius) do
    {x, y} = local(from, p)
    {a, b} = slab(x, dx * p.c + dy * p.s, p.w / 2 + radius)
    {c, d} = slab(y, dy * p.c - dx * p.s, p.h / 2 + radius)
    enter = max(a, c)

    if enter >= 0 and enter <= min(1, min(b, d)) do
      if a > c, do: {enter, p.c, p.s}, else: {enter, -p.s, p.c}
    end
  end

  def distance(a, b), do: :math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2)

  def distance(from, dx, dy, p, padding \\ 0) do
    {x, y} = local(from, p)
    {a, b} = slab(x, dx * p.c + dy * p.s, p.w / 2 + padding)
    {c, d} = slab(y, dy * p.c - dx * p.s, p.h / 2 + padding)
    enter = max(0, max(a, c))
    if enter <= min(b, d), do: enter, else: @far
  end

  defp slab(x, d, r) when d > 0, do: {(-r - x) / d, (r - x) / d}
  defp slab(x, d, r) when d < 0, do: {(r - x) / d, (-r - x) / d}
  defp slab(x, _, r) when abs(x) <= r, do: {-@far, @far}
  defp slab(_, _, _), do: {@far, -@far}

  defp local(at, p) do
    x = at.x - p.x
    y = at.y - p.y
    {x * p.c + y * p.s, y * p.c - x * p.s}
  end

  def cells(p) do
    w = (abs(p.c) * p.w + abs(p.s) * p.h) / 2
    h = (abs(p.s) * p.w + abs(p.c) * p.h) / 2

    for i <- floor((p.x - w) / 30)..(ceil((p.x + w) / 30) - 1),
        j <- floor((p.y - h) / 30)..(ceil((p.y + h) / 30) - 1),
        {x, y} = local(%{x: i * 30 + 15, y: j * 30 + 15}, p),
        abs(x) < p.w / 2 + 14 and abs(y) < p.h / 2 + 14,
        do: {i, j}
  end
end
