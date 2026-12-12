defmodule Flamingo.GameModes.Arena.Rules do
  alias Flamingo.GameModes.Arena.{Geometry, Level}

  @tick_rate 30
  @view %{width: 1056, height: 594}
  @radius 14
  @speed 240
  @max_health 100
  @far 1.0e9
  @vision %{eyes: 8, reach: 0.85, sense: 90}
  @pistol %{magazine: 8, cooldown: 4, reload: 36, damage: 34, knockback: 10}

  def tick_rate, do: @tick_rate
  def width, do: Level.width()
  def height, do: Level.height()
  def radius, do: @radius
  def pistol, do: @pistol
  def max_health, do: @max_health

  def world,
    do: %{
      level: Level.id(),
      width: width(),
      height: height(),
      view: @view,
      radius: @radius,
      speed: @speed,
      tick_rate: @tick_rate,
      pistol: @pistol,
      max_health: @max_health,
      vision: @vision,
      floors: Level.floors(),
      decals: Level.decals(),
      pieces: Level.pieces()
    }

  def move(player, {0, 0}, _walls), do: player

  def move(player, {x, y}, walls) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)
    Map.merge(player, settle(%{x: player.x + x * step, y: player.y + y * step}, walls))
  end

  def settle(point, walls) do
    Enum.reduce(walls, point, fn {p, _}, at -> Geometry.push(at, p, @radius) end)
  end

  def sees?(from, to, walls) do
    (to.x - from.x) ** 2 + (to.y - from.y) ** 2 <= @vision.sense ** 2 or
      Enum.any?(eyes(from), fn eye -> Enum.any?(eyes(to), &clear?(eye, &1, walls, :sight)) end)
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
      (mode == :sight and not p.blocks_view) or Geometry.distance(from, dx, dy, p) >= 1
    end)
  end

  def trace(from, dx, dy, walls) do
    {limit, hit, glass} =
      Enum.reduce(walls, {@far, nil, []}, fn {p, id}, {limit, hit, glass} = acc ->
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
