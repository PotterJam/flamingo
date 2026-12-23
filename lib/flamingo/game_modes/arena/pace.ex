defmodule Flamingo.GameModes.Arena.Pace do
  alias Flamingo.GameModes.Arena.Rules

  @burst 22

  def rested, do: %{pace: @burst}

  def tick(player), do: %{player | pace: min(player.pace + 1, @burst)}

  def move(%{pace: 0} = player, _input, _walls), do: player

  def move(player, input, walls),
    do: Rules.move(%{player | pace: player.pace - 1}, input.move, walls)
end
