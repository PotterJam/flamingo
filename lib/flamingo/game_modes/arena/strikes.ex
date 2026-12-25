defmodule Flamingo.GameModes.Arena.Strikes do
  alias Flamingo.GameModes.Arena.{Geometry, Rewind, Rules}

  @damage 34
  @nearest 36
  @launch %{distance: 83, angle: -0.42}
  @slide 8

  @moves %{
    jab: %{
      contact: 3,
      length: 6,
      link: 10,
      next: :cross,
      lunge: [1, 2, 2, 12, 5],
      area: %{from: 26, to: 32, width: 12, angles: [0]},
      spacing: 48,
      fist: 42
    },
    cross: %{
      contact: 4,
      length: 8,
      link: 12,
      next: :kick,
      lunge: [0, 0, 0, 0, 7, 4],
      area: %{from: 26, to: 38, width: 12, angles: [0]},
      spacing: 47,
      fist: 47
    },
    kick: %{
      contact: 5,
      length: 13,
      link: 8,
      next: :jab,
      lunge: [1, 1, 1, 1, 1, 0, 0, 0, 0, 5],
      area: %{from: 20, to: 44, width: 6, angles: for(i <- 0..7, do: -0.2 + i * 0.27)},
      spacing: 60,
      fist: 40
    }
  }

  def rules,
    do: %{magazine: 0, cooldown: 0, moves: @moves, nearest: @nearest, slide: @slide}

  def rested, do: %{strike: nil, swing: 0, queued: false}

  def step(%{weapon: :fists} = player, input) do
    if Rules.dashing?(player), do: Map.merge(player, rested()), else: swing(player, input)
  end

  def step(player, _input), do: player

  defp swing(%{strike: nil} = player, input),
    do: if(input.fire, do: start(player, :jab, input), else: player)

  defp swing(player, input) do
    %{length: length, link: link, next: next} = @moves[player.strike]
    finisher = next == :jab
    swing = player.swing + 1

    cond do
      swing < length ->
        %{player | swing: swing, queued: player.queued or (input.fire and not finisher)}

      player.queued or input.fire ->
        start(player, next, input)

      swing == length + link or (finisher and input.move != {0, 0}) ->
        Map.merge(player, rested())

      true ->
        %{player | swing: swing}
    end
  end

  defp start(player, strike, input),
    do: %{player | strike: strike, swing: 0, queued: false, heading: input.aim}

  def striking?(%{strike: strike, swing: swing}) when strike != nil,
    do: swing < @moves[strike].length

  def striking?(_player), do: false

  def lunge(%{strike: strike, swing: swing, heading: heading} = player, walls) do
    distance = Enum.at(@moves[strike].lunge, swing, 0)
    Map.merge(player, Rules.settle(ahead(player, heading, distance), walls))
  end

  def thrown(_id, %{swing: swing}, %{swing: swing}, _input), do: []

  def thrown(id, _before, %{strike: strike, swing: swing} = player, input) do
    if strike && swing == @moves[strike].contact,
      do: [
        %{
          shooter: id,
          seq: player.seq,
          strike: strike,
          x: player.x,
          y: player.y,
          aim: player.heading,
          view_tick: input.view_tick
        }
      ],
      else: []
  end

  def resolve(%{strike: strike, aim: aim} = punch, tick, history, players, walls) do
    at = Rewind.seen_at(punch.view_tick, tick)
    seen = Rewind.players(players, history, at, punch.shooter)
    %{area: area} = move = @moves[strike]
    spokes = for angle <- area.angles, do: {:math.cos(aim + angle), :math.sin(aim + angle)}

    people =
      for {id, %{alive: true} = target} <- seen,
          id != punch.shooter,
          Enum.any?(spokes, &brushes?(punch, &1, area, target)),
          open?(punch, target, walls),
          do: {Geometry.distance(punch, target) - Rules.radius(), {:person, id}}

    pieces =
      for {piece, id} <- walls,
          breakable?(piece),
          Enum.any?(spokes, &strikes?(punch, &1, area, piece)),
          near = Geometry.nearest(punch, piece),
          open?(punch, near, walls),
          do: {Geometry.distance(punch, near), {:piece, id}}

    touched = Enum.sort_by(people ++ pieces, &elem(&1, 0))
    struck = if sweeps?(area), do: touched, else: Enum.take(touched, 1)

    {for(
       {_, {:person, id}} <- struck,
       do: shot(punch, move, id, tick, seen[id], players[id], walls)
     ), for({_, {:piece, id}} <- struck, do: {id, round(aim * 180 / :math.pi())})}
  end

  defp sweeps?(%{angles: angles}), do: length(angles) > 1

  defp breakable?(piece),
    do: piece.hits != nil and (piece.material == "glass" or Map.has_key?(piece, :sprite))

  defp brushes?(at, {dx, dy}, area, target) do
    {x, y} = {target.x - at.x, target.y - at.y}
    along = (x * dx + y * dy) |> max(area.from) |> min(area.to)
    (x - dx * along) ** 2 + (y - dy * along) ** 2 <= (area.width + Rules.radius()) ** 2
  end

  defp strikes?(at, {dx, dy}, area, piece) do
    tip = %{x: at.x + dx * area.from, y: at.y + dy * area.from}
    Geometry.distance(tip, dx, dy, piece, area.width) <= area.to - area.from
  end

  defp open?(from, to, walls) do
    {dx, dy} = {to.x - from.x, to.y - from.y}
    Enum.all?(walls, fn {piece, _} -> Geometry.distance(from, dx, dy, piece) >= 0.98 end)
  end

  defp shot(punch, %{area: area} = move, id, tick, seen, target, walls) do
    {x, y} = {seen.x - punch.x, seen.y - punch.y}
    heading = if sweeps?(area), do: :math.atan2(y, x), else: punch.aim
    along = x * :math.cos(heading) + y * :math.sin(heading)
    struck = slide(seen, ahead(punch, heading, max(along, @nearest)), walls)
    shoved = slide(struck, ahead(punch, heading, max(along, move.spacing)), walls)
    push = %{x: shoved.x - seen.x, y: shoved.y - seen.y}
    pushed = slide(target, %{x: target.x + push.x, y: target.y + push.y}, walls)
    shove = Map.merge(push, %{by: punch.shooter, tick: tick + 1})
    landing = ahead(struck, heading + @launch.angle, @launch.distance)
    contact = ahead(punch, heading, move.fist)
    facing = %{aim: heading + :math.pi()}

    %{
      shooter: punch.shooter,
      seq: punch.seq,
      strike: punch.strike,
      hit: id,
      damage: @damage,
      shove: pushed |> Map.merge(facing) |> Map.put(:shoves, Rewind.shove(target.shoves, shove)),
      body: Map.merge(slide(struck, landing, walls), facing),
      x1: punch.x,
      y1: punch.y,
      x2: contact.x,
      y2: contact.y
    }
  end

  defp ahead(at, angle, distance),
    do: %{x: at.x + :math.cos(angle) * distance, y: at.y + :math.sin(angle) * distance}

  defp slide(from, to, walls) do
    {dx, dy} = {to.x - from.x, to.y - from.y}
    steps = ceil(:math.sqrt(dx * dx + dy * dy) / @slide)

    Enum.reduce(1..steps//1, Map.take(from, [:x, :y]), fn _, at ->
      Rules.settle(%{x: at.x + dx / steps, y: at.y + dy / steps}, walls)
    end)
  end
end
