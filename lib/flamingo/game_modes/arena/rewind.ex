defmodule Flamingo.GameModes.Arena.Rewind do
  @ticks 10
  @kept 12

  def record(history, tick, players) do
    positions =
      for {id, %{alive: true} = p} <- players, into: %{}, do: {id, %{x: p.x, y: p.y}}

    Enum.take([{tick, positions} | history], @kept)
  end

  def seen_at(view_tick, tick), do: view_tick |> max(tick - @ticks) |> min(tick)

  def shove(shoves, shove), do: [shove | Enum.filter(shoves, &(&1.tick > shove.tick - @ticks))]

  def players(players, history, at, shooter) do
    positions = positions_at(history, at)

    Map.new(players, fn
      {id, player} when is_map_key(positions, id) ->
        {id,
         for %{by: ^shooter} = shove <- player.shoves, reduce: Map.merge(player, positions[id]) do
           seen ->
             due = (shove.tick - at) |> max(0) |> min(1)
             %{seen | x: seen.x + shove.x * due, y: seen.y + shove.y * due}
         end}

      current ->
        current
    end)
  end

  defp positions_at(history, at) do
    from = floor(at)
    t = at - from

    case {List.keyfind(history, from, 0), List.keyfind(history, from + 1, 0)} do
      {{_, a}, {_, b}} ->
        Map.new(a, fn {id, p} ->
          q = Map.get(b, id, p)
          {id, %{x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}}
        end)

      {{_, a}, nil} ->
        a

      _ ->
        %{}
    end
  end
end
