defmodule Flamingo.GameModes.Arena.Bots do
  @range 160

  def inputs(state), do: Map.new(state.bots, &{&1, [input(state, &1)]})

  defp input(state, id) do
    me = state.players[id]

    nearest =
      state.players
      |> Map.drop(state.bots)
      |> Map.values()
      |> Enum.min_by(&((&1.x - me.x) ** 2 + (&1.y - me.y) ** 2), fn -> nil end)

    case nearest do
      nil ->
        %{seq: me.seq, move: {0, 0}, aim: me.aim}

      target ->
        dx = target.x - me.x
        dy = target.y - me.y
        distance = :math.sqrt(dx * dx + dy * dy)
        move = if distance > @range, do: {dx / distance, dy / distance}, else: {0, 0}
        %{seq: me.seq, move: move, aim: :math.atan2(dy, dx)}
    end
  end
end
