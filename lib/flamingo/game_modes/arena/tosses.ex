defmodule Flamingo.GameModes.Arena.Tosses do
  alias Flamingo.GameModes.Arena.{Geometry, Rewind, Rules, Strikes}

  @stun div(Rules.tick_rate(), 2)

  def remaining(player), do: player.stun / @stun

  def launch(id, player, view_tick) do
    %{
      kind: player.weapon,
      owner: id,
      seq: player.seq,
      ammo: player.ammo,
      x: player.x,
      y: player.y,
      aim: player.aim,
      view_tick: view_tick,
      bounced: false,
      flight: Rules.toss().flight
    }
  end

  def step(tosses, tick, history, walls, players, pool) do
    %{radius: padding, hit_radius: hit_radius, clearance: clearance} = Rules.toss()
    radius = Rules.hit_radius() + hit_radius

    Enum.reduce(tosses, {[], players, pool}, fn gun, {flying, players, pool} ->
      at = Rewind.seen_at(gun.view_tick, tick - 1) + 1
      step = if gun.bounced, do: Rules.toss().rebound, else: Rules.toss().step
      dx = :math.cos(gun.aim)
      dy = :math.sin(gun.aim)

      contact = Geometry.first_contact(gun, dx * step, dy * step, walls, padding)
      wall = if contact, do: elem(contact, 0) * step, else: step

      hits =
        for {id, %{alive: true} = player} <- Rewind.players(players, history, at, gun.owner),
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

      gun = %{
        gun
        | x: gun.x + dx * distance,
          y: gun.y + dy * distance,
          flight: gun.flight - 1,
          view_tick: at
      }

      cond do
        contact && !hit && !gun.bounced ->
          {_, nx, ny} = contact
          dot = dx * nx + dy * ny
          aim = :math.atan2(dy - 2 * dot * ny, dx - 2 * dot * nx)
          gun = %{gun | bounced: true, aim: aim, flight: max(2, gun.flight)}
          {[gun | flying], players, pool}

        hit || contact || gun.flight == 0 ->
          players = if hit, do: Map.update!(players, hit, &knock_down/1), else: players
          drop = Map.drop(gun, [:flight, :aim, :bounced, :view_tick])
          drop = Enum.reduce(walls, drop, fn {p, _}, at -> Geometry.push(at, p, clearance) end)
          {flying, players, %{pool | active: [drop | pool.active]}}

        true ->
          {[gun | flying], players, pool}
      end
    end)
  end

  defp knock_down(player) do
    %{player | stun: @stun, dash: min(player.dash, Rules.dash().recharge)}
    |> Map.merge(Strikes.rested())
  end
end
