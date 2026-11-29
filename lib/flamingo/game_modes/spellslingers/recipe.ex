defmodule Flamingo.GameModes.Spellslingers.Recipe do
  use Flamingo.GameModes.Spellslingers.Rules

  alias Flamingo.GameModes.Spellslingers.{Fx, Physics, Spells, Terrain, Timeline, Units}

  @flight %{bounces: 0, homing: false, drill: 0, hops: 0, impact: []}

  @parts [
    %{
      part: :blast,
      label: "Blast",
      info: "Blows a crater, hurting and knocking back whoever is near.",
      fields: [
        {:radius, "Radius", nil, 1, 30},
        {:damage, "Damage", nil, 0, 150},
        {:knock, "Knock", nil, 0, 150}
      ]
    },
    %{
      part: :crater,
      label: "Dig",
      info: "Digs a round hole in the land, harming nobody.",
      fields: [{:size, "Radius", 6, 1, 30}]
    },
    %{
      part: :tunnel,
      label: "Tunnel",
      info: "Digs a straight tunnel on the way the spell was going.",
      fields: [{:size, "Width", 3, 1, 8}, {:length, "Length", 30, 4, 120}]
    },
    %{
      part: :build,
      label: "Build",
      info: "Raises mud: a shelf across, a wall upward or a round mound.",
      fields: [{:shape, "Shape", :shelf, [:shelf, :wall, :mound], nil}, {:size, "Size", 7, 2, 24}]
    },
    %{
      part: :shove,
      label: "Push / pull",
      info: "Throws everyone near away from the spot, or pulls them in when negative.",
      fields: [{:size, "Reach", 12, 2, 60}, {:knock, "Strength", 45, -120, 120}]
    },
    %{
      part: :scatter,
      label: "Scatter",
      info: "Flings bombs up and out of the spot, each blasting where it lands.",
      fields: [
        {:count, "Bombs", 5, 1, 12},
        {:spread, "Spread", 18, 0, 60},
        {:lift, "Lift", 26, 0, 80},
        {:radius, "Radius", 5, 1, 20},
        {:damage, "Damage", 16, 0, 100},
        {:knock, "Knock", 20, 0, 100}
      ]
    },
    %{
      part: :rain,
      label: "Rain",
      info: "Drops bombs from the sky across the spot, a moment apart.",
      fields: [
        {:count, "Bombs", 5, 1, 16},
        {:spread, "Spread", 24, 0, 200},
        {:radius, "Radius", 6, 1, 20},
        {:damage, "Damage", 20, 0, 100},
        {:knock, "Knock", 24, 0, 100}
      ]
    },
    %{
      part: :teleport,
      label: "Teleport",
      info: "Moves the caster to the spot.",
      fields: []
    }
  ]

  @part_ids Enum.map(@parts, & &1.part)

  def parts, do: @parts
  def part_ids, do: @part_ids
  def flight_defaults, do: @flight

  def with_defaults(%{part: kind} = part, spell) do
    spec = Enum.find(@parts, &(&1.part == kind))

    Enum.reduce(spec.fields, part, fn {key, _label, default, _min, _max}, part ->
      Map.put_new(part, key, default || Map.get(spell, key))
    end)
  end

  def cast(fx, actor, spell, angle, power) do
    recipe = Map.merge(@flight, spell.recipe || %{})
    flying = %{spell | radius: 0}
    land = fn fx, pos, dir -> travel(fx, actor, spell, recipe, pos, dir) end

    cond do
      spell.aimless or spell.quick ->
        wizard = fx.state.units[actor]
        pos = {wizard.x + 0.5, wizard.y + 0.5}
        land.(Spells.add_segment(fx, [pos, pos], 0, spell.id, 0, true), pos, {0.0, 1.0})

      spell.place and spell.sky ->
        {x, _} = fx.target
        x = clamp(x, 2, @width - 3)
        origin = {x, Terrain.sky_row(fx.state, floor(x)) - 6.0}
        {path, impact} = Physics.fly(fx.state, origin, {0.0, 8.0}, %{spell | wind: 0.0}, nil)
        fx = Spells.add_flight(fx, path, 0, spell.id, 0, impact)
        if Spells.struck?(impact), do: land.(fx, elem(impact, 1), {0.0, 1.0}), else: fx

      spell.place ->
        {x, y} = Terrain.surface_above(fx.state, elem(fx.target, 0), elem(fx.target, 1))
        fx = Spells.add_segment(fx, [{x, y - 3}, {x, y}], 0, spell.id, 0, true)
        land.(fx, {x, y}, {0.0, 1.0})

      true ->
        origin = Units.caster_origin(fx.state, actor)
        velocity = Physics.launch(spell, angle, power)
        aim = Physics.direction(angle)
        steer = if recipe.homing, do: Spells.homing(fx.state, actor)

        if recipe.bounces > 0 do
          burst = fn fx, pos -> land.(fx, pos, aim) end
          Spells.bounce(fx, actor, flying, origin, velocity, actor, 0, recipe.bounces, burst)
        else
          {path, impact} = Physics.fly(fx.state, origin, velocity, spell, actor, steer)
          fx = Spells.add_flight(fx, path, 0, spell.id, 0, impact)

          if Spells.struck?(impact),
            do: land.(fx, elem(impact, 1), heading(path, aim)),
            else: Spells.fizzle(fx)
        end
    end
  end

  defp travel(fx, actor, spell, recipe, pos, dir) do
    {fx, pos} = if recipe.drill > 0, do: drill(fx, spell, pos, dir, recipe.drill), else: {fx, pos}
    burst = fn fx, pos -> impact(fx, actor, spell, recipe.impact, pos, dir) end

    if recipe.hops > 0 do
      walk = %{hops: recipe.hops, hop: [5, 7], leap: [11, 5]}
      crawler = %{spell | radius: 0, walk: walk}
      {x, y} = pos
      hare = %{kind: :hare, x: clamp(floor(x), 0, @width - 1), y: floor(y)}
      side = if elem(dir, 0) < 0, do: -1, else: 1

      case Units.free_spot(fx.state, hare.x, hare.y, hare) do
        {:ok, hare} ->
          {hare, _} = Units.settle(fx.state, hare)
          Spells.hop(fx, actor, crawler, hare, side, fx.state.clock, 0, false, burst)

        :error ->
          burst.(fx, pos)
      end
    else
      burst.(fx, pos)
    end
  end

  defp drill(fx, spell, {x, y}, {dx, dy}, cells) do
    points =
      Enum.reduce_while(1..(cells * 2), [], fn i, points ->
        {px, py} = {x + dx * i / 2, y + dy * i / 2}

        if px < 0 or px >= @width or py < 0 or py >= fx.state.water_level,
          do: {:halt, points},
          else: {:cont, [{px, py} | points]}
      end)
      |> Enum.reverse()

    case points do
      [] ->
        {fx, {x, y}}

      _ ->
        start = fx.state.clock

        digs =
          Enum.with_index(points, fn {px, py}, i -> {start + div(i, 3) + 1, [{px, py, 2.2}]} end)

        fx = Fx.dig(fx, digs)
        fx = %{fx | state: Units.unbury_all(fx.state)}
        path = [{x, y} | Enum.take_every(points, 3)]
        fx = Spells.add_segment(fx, path, start, spell.id, 0, true)
        {fx, List.last(points)}
    end
  end

  defp impact(fx, actor, spell, parts, pos, dir) do
    Enum.reduce(parts, fx, fn part, fx ->
      run_part(fx, actor, spell, with_defaults(part, spell), pos, dir)
    end)
  end

  defp run_part(fx, actor, spell, %{part: :blast} = p, pos, _dir) do
    fx = Spells.add_segment(fx, [pos, pos], fx.state.clock, spell.id, p.radius, true)
    Physics.explode(fx, actor, pos, p.radius, p.damage, p.knock)
  end

  defp run_part(fx, _actor, _spell, %{part: :crater} = p, {x, y}, _dir) do
    fx = Fx.dig(fx, [{fx.state.clock, [{x, y, p.size}]}])
    %{fx | state: Units.unbury_all(fx.state)}
  end

  defp run_part(fx, _actor, _spell, %{part: :tunnel} = p, {x, y}, {dx, dy}) do
    start = fx.state.clock
    digs = for i <- 0..p.length, do: {start + div(i, 2), [{x + dx * i, y + dy * i, p.size * 1.0}]}
    fx = Fx.dig(fx, digs)
    %{fx | state: Units.unbury_all(fx.state)}
  end

  defp run_part(fx, _actor, _spell, %{part: :build} = p, {x, y}, _dir) do
    circles =
      case p.shape do
        :wall -> for dy <- 0..(p.size * 2), do: {x, y - dy / 2, 1.4}
        :mound -> [{x, y, p.size * 1.0}]
        _shelf -> for dx <- -p.size..p.size, do: {x + dx, y - 1.5, 1.2}
      end

    %{fx | state: Units.raise_ground(fx.state, circles)}
  end

  defp run_part(fx, actor, _spell, %{part: :shove} = p, {x, y}, _dir) do
    fx.state
    |> Units.living()
    |> Enum.reject(&(&1.id == actor))
    |> Enum.reduce(fx, fn unit, fx ->
      {cx, cy} = Units.center(unit)
      distance = :math.sqrt((cx - x) ** 2 + (cy - y) ** 2)

      if distance <= p.size do
        {nx, ny} =
          if distance < 0.5, do: {0.0, -1.0}, else: {(cx - x) / distance, (cy - y) / distance}

        force = p.knock * (1 - distance / (p.size + 2))
        Fx.push(fx, unit.id, {nx * force, ny * force - abs(force) * 0.5})
      else
        fx
      end
    end)
  end

  defp run_part(fx, actor, spell, %{part: :scatter} = p, {x, y}, _dir) do
    bomb = bomb(spell, p)

    Enum.reduce(spread(p.count, p.spread), fx, fn vx, fx ->
      origin = {x, y - 1.5}
      Spells.drop_bomb(fx, actor, bomb, spell.id, origin, {vx, -p.lift * 1.0}, fx.state.clock)
    end)
  end

  defp run_part(fx, actor, spell, %{part: :rain} = p, {x, _y}, _dir) do
    bomb = bomb(spell, p)
    start = fx.state.clock

    spread(p.count, p.spread / 2)
    |> Enum.with_index()
    |> Enum.reduce(fx, fn {offset, i}, fx ->
      column = clamp(x + offset, 2, @width - 3)
      Spells.meteor(Fx.at(fx, start), column, start + i * 4, bomb, actor)
    end)
  end

  defp run_part(fx, actor, spell, %{part: :teleport}, {x, y}, _dir) do
    wizard = fx.state.units[actor]

    case Units.free_spot(fx.state, floor(x), floor(y), wizard) do
      {:ok, moved} ->
        state = Timeline.move(fx.state, actor, "blink", fx.state.clock, [{moved.x, moved.y}])
        from = {wizard.x + 0.5, wizard.y - 1.0}
        fx = %{fx | state: Units.put_unit(state, moved)}

        Spells.add_segment(
          fx,
          [from, {moved.x + 0.5, moved.y - 1.0}],
          fx.state.clock,
          spell.id,
          0,
          true
        )

      :error ->
        %{fx | state: Units.log(fx.state, "…but there was no room to land.")}
    end
  end

  defp bomb(spell, p),
    do: %{spell | radius: p.radius, damage: p.damage, knock: p.knock, gravity: 1.0, wind: 0.6}

  defp spread(1, _width), do: [0.0]

  defp spread(count, width),
    do: for(i <- 0..(count - 1), do: -width + 2 * width * i / (count - 1))

  defp heading(path, fallback) do
    case Enum.take(path, -2) do
      [{x0, y0}, {x1, y1}] when x0 != x1 or y0 != y1 ->
        d = :math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2)
        {(x1 - x0) / d, (y1 - y0) / d}

      _ ->
        fallback
    end
  end
end
