defmodule FlamingoWeb.GameModes.Spellslingers.Workshop.SpellDraft do
  alias Flamingo.GameModes.Spellslingers.{Recipe, Spellbook}

  @effects [
    recipe: "Built from parts",
    blast: "Blast where it lands",
    bounce: "Bounce three times, then blast",
    holy: "Bounce once, then a big blast",
    swarm: "Blast, then scatter bombs",
    egg: "Blast and shake, then scatter bombs",
    seeker: "Home in, then blast",
    hare: "Land, crawl on, then blast",
    hook: "Hook a flamingo and pull it in",
    tunnel: "Dig a straight tunnel",
    blastrune: "Lay an egg that goes off at turn end",
    meteors: "Rain five bombs on a spot",
    slab: "Raise a mud shelf",
    broom: "Fly for the rest of the turn",
    blink: "Teleport to a spot",
    anvil: "Slam down through the land",
    quake: "Shake the island, hurt everyone else",
    starfall: "Rain bombs over the whole map"
  ]

  @spot_effects [:meteors, :slab, :blink, :anvil]

  @casts [
    {"Thrown lob", "charge"},
    {"Straight beam", "beam"},
    {"Placed nearby", "place"},
    {"Dropped anywhere", "sky"},
    {"At your feet", "aimless"},
    {"Quick, keeps the turn", "quick"}
  ]

  @schools ~w(fire earth storm nature arcane)a

  @numbers [
    {:radius, "Radius", :int, 0, 40},
    {:damage, "Damage", :int, 0, 200},
    {:knock, "Knock", :int, 0, 200},
    {:gravity, "Gravity", :float, 0, 3},
    {:wind, "Wind", :float, 0, 3},
    {:speed, "Speed", :float, 0.2, 3},
    {:range, "Reach", :int?, 1, 300},
    {:unlock, "Unlock turn", :int, 0, 20},
    {:size, "Size px", :int, 6, 64},
    {:heading, "Heading°", :int?, -180, 360},
    {:sprite, "Frame", :int, 0, 17}
  ]

  @flags [
    spin: "Spins",
    faces: "Faces its way",
    meteor: "Sky whistle",
    grand: "Grand spell"
  ]

  @flight [
    {:bounces, "Bounces", 0, 6},
    {:drill, "Drill cells", 0, 80},
    {:hops, "Crawl hops", 0, 20}
  ]

  def effects, do: Enum.map(@effects, fn {id, label} -> {"#{id} · #{label}", id} end)

  def casts(%{effect: effect}) when effect in @spot_effects,
    do: Enum.filter(@casts, fn {_, cast} -> cast in ["place", "sky"] end)

  def casts(_spell), do: @casts

  def schools, do: @schools
  def numbers, do: @numbers
  def flags, do: @flags
  def flight, do: @flight

  def cast_of(%{quick: true}), do: "quick"
  def cast_of(%{aimless: true}), do: "aimless"
  def cast_of(%{place: true, sky: true}), do: "sky"
  def cast_of(%{place: true}), do: "place"
  def cast_of(%{gravity: g}) when g == 0, do: "beam"
  def cast_of(_spell), do: "charge"

  def blank(spells) do
    ids = MapSet.new(spells, & &1.id)
    n = Enum.find(1..999, &(not MapSet.member?(ids, "custom#{&1}")))

    Spellbook.build(%{
      id: "custom#{n}",
      name: "New spell #{n}",
      blurb: "A spell built in the workshop.",
      effect: :recipe,
      color: "#8b5cf6",
      sprite: 0,
      radius: 8,
      damage: 30,
      knock: 30,
      recipe: %{impact: [%{part: :blast}]}
    })
  end

  def params(spell) do
    numbers = for {key, _, _, _, _} <- @numbers, into: %{}, do: {"#{key}", show(spell[key])}
    flags = for {key, _} <- @flags, into: %{}, do: {"#{key}", spell[key]}

    Map.merge(numbers, flags)
    |> Map.merge(%{
      "id" => spell.id,
      "name" => spell.name,
      "blurb" => Map.get(spell, :blurb, ""),
      "color" => spell.color,
      "effect" => "#{spell.effect}",
      "cast" => cast_of(spell),
      "school" => "#{spell.school}",
      "ammo" => if(spell.ammo == :infinite, do: "", else: "#{spell.ammo}"),
      "traits" => Enum.map(spell.traits, &"#{&1}")
    })
  end

  defp show(nil), do: ""
  defp show(value), do: "#{value}"

  def apply(spell, params, traits, taken) do
    numbers =
      for {key, _, kind, low, high} <- @numbers,
          Map.has_key?(params, "#{key}"),
          into: %{},
          do: {key, number(params["#{key}"], kind, low, high, spell[key])}

    flags =
      for {key, _} <- @flags,
          Map.has_key?(params, "#{key}"),
          into: %{},
          do: {key, params["#{key}"] == "true"}

    spell
    |> Map.merge(numbers)
    |> Map.merge(flags)
    |> text(:name, params["name"])
    |> text(:blurb, params["blurb"])
    |> put_color(params["color"])
    |> put_id(params["id"], taken)
    |> put_ammo(params["ammo"])
    |> put_atom(:school, params["school"], @schools)
    |> put_traits(params["traits"], traits)
    |> put_cast(params["cast"], cast_of(spell))
    |> put_effect(params["effect"])
    |> put_spot()
    |> put_scatter(params["scatter"])
    |> put_walk(params["walk"])
    |> put_recipe(params["recipe"])
    |> Spellbook.build()
  end

  defp number(text, kind, low, high, current) do
    parsed = Float.parse(String.trim(to_string(text)))

    cond do
      kind in [:int?, :float?] and String.trim(to_string(text)) == "" -> nil
      parsed == :error -> current
      true -> parsed |> elem(0) |> max(low) |> min(high) |> as(kind)
    end
  end

  defp as(value, kind) when kind in [:int, :int?], do: round(value)
  defp as(value, _kind), do: value * 1.0

  defp text(spell, _key, nil), do: spell

  defp text(spell, key, value) do
    case String.trim(value) do
      "" when key == :name -> spell
      trimmed -> Map.put(spell, key, trimmed)
    end
  end

  defp put_color(spell, color) when is_binary(color) do
    if color =~ ~r/^#[0-9a-fA-F]{6}$/, do: %{spell | color: String.downcase(color)}, else: spell
  end

  defp put_color(spell, _), do: spell

  defp put_id(spell, id, taken) when is_binary(id) do
    id = String.trim(id)

    if id =~ ~r/^[a-z][a-z0-9_]{1,23}$/ and id not in taken,
      do: %{spell | id: id},
      else: spell
  end

  defp put_id(spell, _id, _taken), do: spell

  defp put_ammo(spell, nil), do: spell

  defp put_ammo(spell, text) do
    case {String.trim(text), Integer.parse(String.trim(text))} do
      {"", _} -> %{spell | ammo: :infinite}
      {_, {n, ""}} -> %{spell | ammo: n |> max(0) |> min(99)}
      _ -> spell
    end
  end

  defp put_atom(spell, key, value, allowed) do
    case Enum.find(allowed, &("#{&1}" == value)) do
      nil -> spell
      atom -> Map.put(spell, key, atom)
    end
  end

  defp put_traits(spell, nil, _traits), do: spell

  defp put_traits(spell, picked, traits),
    do: %{spell | traits: for(t <- traits, "#{t}" in picked, do: t)}

  defp put_cast(spell, cast, cast), do: spell
  defp put_cast(spell, nil, _was), do: spell

  defp put_cast(spell, cast, _was) do
    spell = %{
      spell
      | quick: cast == "quick",
        aimless: cast == "aimless",
        place: cast in ["place", "sky"],
        sky: cast == "sky"
    }

    cond do
      cast == "beam" -> %{spell | gravity: 0.0, wind: 0.0, range: spell.range || 60}
      cast == "charge" and spell.gravity == 0 -> %{spell | gravity: 1.0, wind: 1.0}
      true -> spell
    end
  end

  defp put_effect(spell, nil), do: spell

  defp put_effect(spell, effect) do
    case Enum.find(Keyword.keys(@effects), &("#{&1}" == effect)) do
      nil ->
        spell

      :recipe ->
        %{spell | effect: :recipe, recipe: spell.recipe || %{impact: [%{part: :blast}]}}

      atom when atom in [:swarm, :egg] ->
        scatter =
          spell.scatter || %{speeds: [-18, -9, 0, 9, 18], lift: -26.0, bomb: %{radius: 5}}

        %{spell | effect: atom, scatter: scatter}

      :hare ->
        %{spell | effect: :hare, walk: spell.walk || %{hops: 12, hop: [5, 7], leap: [11, 5]}}

      atom when atom in [:hook, :tunnel] ->
        %{spell | effect: atom, range: spell.range || 40}

      atom ->
        %{spell | effect: atom}
    end
  end

  defp put_spot(%{effect: effect, place: false} = spell) when effect in @spot_effects,
    do: put_cast(spell, "sky", nil)

  defp put_spot(spell), do: spell

  defp put_scatter(%{scatter: %{} = scatter} = spell, %{} = params) do
    speeds =
      case params["speeds"] do
        nil ->
          scatter.speeds

        text ->
          parsed =
            for part <- String.split(text, ","),
                {n, _} <- [Float.parse(String.trim(part))],
                do: round(n)

          if parsed == [], do: scatter.speeds, else: Enum.take(parsed, 16)
      end

    bomb =
      for {key, high} <- [radius: 30, damage: 200, knock: 200],
          Map.has_key?(params, "bomb_#{key}"),
          into: scatter.bomb,
          do: {key, number(params["bomb_#{key}"], :int, 1, high, scatter.bomb[key] || spell[key])}

    lift = -number(params["lift"] || "#{-scatter.lift}", :float, 0, 80, -scatter.lift)
    %{spell | scatter: %{scatter | speeds: speeds, lift: lift, bomb: bomb}}
  end

  defp put_scatter(spell, _params), do: spell

  defp put_walk(%{walk: %{} = walk} = spell, %{"hops" => hops}),
    do: %{spell | walk: %{walk | hops: number(hops, :int, 1, 40, walk.hops)}}

  defp put_walk(spell, _params), do: spell

  defp put_recipe(%{effect: :recipe} = spell, %{} = params) do
    recipe = Map.merge(Recipe.flight_defaults(), spell.recipe || %{})

    flight =
      for {key, _, low, high} <- @flight,
          Map.has_key?(params, "#{key}"),
          into: %{},
          do: {key, number(params["#{key}"], :int, low, high, recipe[key])}

    homing =
      if Map.has_key?(params, "homing"), do: params["homing"] == "true", else: recipe.homing

    impact =
      recipe.impact
      |> Enum.with_index()
      |> Enum.map(fn {part, i} -> put_part(part, get_in(params, ["impact", "#{i}"])) end)

    %{
      spell
      | recipe: compact(Map.merge(recipe, flight) |> Map.merge(%{homing: homing, impact: impact}))
    }
  end

  defp put_recipe(spell, _params), do: spell

  defp put_part(part, nil), do: part

  defp put_part(%{part: kind} = part, params) do
    spec = Enum.find(Recipe.parts(), &(&1.part == kind))

    Enum.reduce(spec.fields, part, fn
      {key, _, _, choices, nil}, part when is_list(choices) ->
        put_atom(part, key, params["#{key}"], choices)

      {key, _, _, low, high}, part ->
        case params["#{key}"] do
          nil -> part
          "" -> Map.delete(part, key)
          text -> Map.put(part, key, number(text, :int, low, high, part[key]))
        end
    end)
  end

  def add_part(spell, kind) do
    case Enum.find(Recipe.part_ids(), &("#{&1}" == kind)) do
      nil -> spell
      part -> update_impact(spell, &(&1 ++ [%{part: part}]))
    end
  end

  def remove_part(spell, index), do: update_impact(spell, &List.delete_at(&1, index))

  def move_part(spell, index, by) do
    update_impact(spell, fn parts ->
      to = index + by

      if to < 0 or to >= length(parts),
        do: parts,
        else: parts |> List.delete_at(index) |> List.insert_at(to, Enum.at(parts, index))
    end)
  end

  defp update_impact(%{effect: :recipe} = spell, fun) do
    recipe = spell.recipe || %{impact: []}
    %{spell | recipe: Map.put(recipe, :impact, fun.(Map.get(recipe, :impact, [])))}
  end

  defp update_impact(spell, _fun), do: spell

  defp compact(recipe) do
    Map.reject(recipe, fn {key, value} ->
      key != :impact and Map.get(Recipe.flight_defaults(), key) == value
    end)
  end
end
