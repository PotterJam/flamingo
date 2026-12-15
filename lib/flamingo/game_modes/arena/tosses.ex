defmodule Flamingo.GameModes.Arena.Tosses do
  alias Flamingo.GameModes.Arena.{Geometry, Rules}

  @stun 24

  def remaining(player), do: player.stun / @stun

  def launch(id, player) do
    %{
      kind: :shotgun,
      owner: id,
      seq: player.seq,
      ammo: player.ammo,
      x: player.x,
      y: player.y,
      aim: player.aim,
      flight: Rules.toss().flight
    }
  end

  def step(tosses, walls, players, pool) do
    %{step: step, radius: padding} = Rules.toss()
    radius = Rules.radius() + padding

    Enum.reduce(tosses, {[], players, pool}, fn gun, {flying, players, pool} ->
      dx = :math.cos(gun.aim)
      dy = :math.sin(gun.aim)

      wall =
        Enum.reduce(walls, step, fn {p, _}, d ->
          min(d, Geometry.distance(gun, dx, dy, p, padding))
        end)

      hits =
        for {id, %{alive: true} = player} <- players,
            id != gun.owner,
            x = player.x - gun.x,
            y = player.y - gun.y,
            along = x * dx + y * dy,
            along >= 0,
            across = x * dy - y * dx,
            abs(across) <= radius,
            d = max(0, along - :math.sqrt(radius ** 2 - across ** 2)),
            d < wall,
            do: {d, id}

      {distance, hit} = Enum.min(hits, fn -> {wall, nil} end)
      gun = %{gun | x: gun.x + dx * distance, y: gun.y + dy * distance, flight: gun.flight - 1}

      if distance < step or gun.flight == 0 do
        players = if hit, do: put_in(players[hit].stun, @stun), else: players
        drop = Map.drop(gun, [:flight, :aim])
        {flying, players, %{pool | active: [drop | pool.active]}}
      else
        {[gun | flying], players, pool}
      end
    end)
  end
end
