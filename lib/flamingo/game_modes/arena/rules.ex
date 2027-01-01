defmodule Flamingo.GameModes.Arena.Rules do
  alias Flamingo.GameModes.Arena.{Geometry, Level, Strikes}

  @tick_rate 30
  @view %{width: 1056, height: 594}
  @radius 14
  @hit_radius 15
  @speed 240
  @grenade %{
    speed: 1960,
    momentum: 1,
    flight: 10,
    air: 0.9,
    bounce: 0.84,
    body: 0.3,
    slide: 0.8,
    fuse: 34,
    rest: 10
  }
  @toss %{step: 50, flight: 6, radius: 6, hit_radius: 10, rebound: 25, clearance: 24}
  @dash %{ticks: 6, recharge: 36, boost: 3}
  @max_health 100
  @far 1.0e9
  @vision %{eyes: 8, reach: 0.85, sense: 90}
  @pistol %{
    magazine: 12,
    cooldown: 5,
    reload: 36,
    damage: 34,
    knockback: 10,
    range: @far,
    variation: 2 * :math.pi() / 180,
    spread: [0]
  }
  @shotgun %{
    magazine: 4,
    cooldown: 21,
    damage: 20,
    range: 255,
    variation: :math.pi() / 180,
    spread: for(i <- -4..4, do: i * :math.pi() / 36)
  }

  @bat %{magazine: 4, cooldown: 0, dash: 0.8}

  def tick_rate, do: @tick_rate
  def radius, do: @radius
  def hit_radius, do: @hit_radius
  def pistol, do: @pistol
  def shotgun, do: @shotgun
  def bat, do: @bat
  def toss, do: @toss
  def grenade, do: @grenade
  def dash, do: @dash
  def max_health, do: @max_health

  def deviation(gun, seq) do
    seed = Bitwise.band(seq * 0x9E3779B9, 0xFFFFFFFF)
    mixed = Bitwise.bxor(seed, Bitwise.bsr(seed, 16))
    sample = Bitwise.band(mixed * 0x85EBCA6B, 0xFFFFFFFF)
    (sample / 0x80000000 - 1) * gun.variation
  end

  def world(map) do
    layout = Level.layout(map)

    %{
      level: map,
      width: layout.width,
      height: layout.height,
      view: @view,
      radius: @radius,
      hit_radius: @hit_radius,
      speed: @speed,
      tick_rate: @tick_rate,
      pistol: @pistol,
      shotgun: @shotgun,
      bat: @bat,
      fists: Strikes.rules(),
      toss: @toss,
      grenade: @grenade,
      dash: @dash,
      max_health: @max_health,
      vision: @vision,
      floors: layout.floors,
      decals: layout.decals,
      pieces: layout.pieces
    }
  end

  def dashing?(player), do: player.dash > @dash.recharge

  def advance(player, input, walls) do
    player = player |> dash(input) |> Strikes.step(input)

    cond do
      dashing?(player) ->
        stride = {:math.cos(player.heading), :math.sin(player.heading)}
        pace = if player.weapon == :bat, do: @bat.dash, else: 1
        Enum.reduce(1..@dash.boost, player, fn _, at -> move(at, stride, walls, pace) end)

      Strikes.planted?(player, input) ->
        Strikes.lunge(player, walls)

      true ->
        move(player, input.move, walls)
    end
  end

  defp dash(%{dash: 0} = player, %{dash: true} = input) do
    heading =
      case input.move do
        {0, 0} -> input.aim
        {x, y} -> :math.atan2(y, x)
      end

    %{player | dash: @dash.ticks + @dash.recharge, heading: heading}
  end

  defp dash(player, _input), do: %{player | dash: max(0, player.dash - 1)}

  def move(player, stride, walls, pace \\ 1)
  def move(player, {0, 0}, _walls, _pace), do: player

  def move(player, {x, y}, walls, pace) do
    step = pace * @speed / @tick_rate / :math.sqrt(x * x + y * y)
    Map.merge(player, settle(%{x: player.x + x * step, y: player.y + y * step}, walls))
  end

  def settle(point, walls) do
    Enum.reduce(walls, point, fn {p, _}, at -> Geometry.push(at, p, @radius) end)
  end

  def in_view?(from, to, layout) do
    left = max(0, min(from.x - @view.width / 2, layout.width - @view.width))
    top = max(0, min(from.y - @view.height / 2, layout.height - @view.height))

    to.x >= left and to.x <= left + @view.width and to.y >= top and to.y <= top + @view.height
  end

  def sees?(from, to, walls) do
    dx = to.x - from.x
    dy = to.y - from.y

    if dx * dx + dy * dy <= @vision.sense ** 2 do
      true
    else
      blockers =
        Enum.filter(walls, fn {p, _} ->
          p.blocks_view and Geometry.distance(from, dx, dy, p, @radius * @vision.reach) <= 1
        end)

      targets = eyes(to)
      Enum.any?(eyes(from), fn eye -> Enum.any?(targets, &clear?(eye, &1, blockers, :sight)) end)
    end
  end

  def eyes(at) do
    for i <- 0..(@vision.eyes - 1) do
      angle = 2 * :math.pi() * i / @vision.eyes
      reach = @radius * @vision.reach
      %{x: at.x + :math.cos(angle) * reach, y: at.y + :math.sin(angle) * reach}
    end
  end

  def clear?(from, to, walls, mode) do
    dx = to.x - from.x
    dy = to.y - from.y

    Enum.all?(walls, fn {p, _} ->
      (mode == :sight and not p.blocks_view) or
        (mode == :fire and (p.material == "glass" or p.hits != nil)) or
        Geometry.distance(from, dx, dy, p) >= 1
    end)
  end

  def trace(from, dx, dy, walls, range \\ @far) do
    {limit, hit, glass} =
      Enum.reduce(walls, {range, nil, []}, fn {p, id}, {limit, hit, glass} = acc ->
        distance = Geometry.distance(from, dx, dy, p)

        cond do
          distance >= limit -> acc
          p.material == "glass" and p.hits != nil -> {limit, hit, [{id, distance} | glass]}
          p.material == "glass" -> acc
          p.hits == nil -> {distance, nil, glass}
          true -> {distance, id, glass}
        end
      end)

    {limit, if(hit, do: [{hit, limit} | glass], else: glass)}
  end
end
