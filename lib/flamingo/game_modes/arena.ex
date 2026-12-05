defmodule Flamingo.GameModes.Arena do
  @tick_rate 30
  @width 960
  @height 540
  @radius 14
  @speed 240
  @spawn_ring 180
  @spawns 8

  def tick_rate, do: @tick_rate

  def world,
    do: %{width: @width, height: @height, radius: @radius, speed: @speed, tick_rate: @tick_rate}

  def new, do: %{phase: :lobby, players: %{}, inputs: %{}, tick: 0}

  def history(_result), do: nil

  def admit_member(state, %{id: id}, _context) do
    index = map_size(state.players)
    angle = 2 * :math.pi() * rem(index, @spawns) / @spawns

    spawn = %{
      x: @width / 2 + @spawn_ring * :math.cos(angle),
      y: @height / 2 + @spawn_ring * :math.sin(angle),
      aim: angle + :math.pi(),
      seq: 0
    }

    ok(%{state | players: Map.put(state.players, id, spawn)})
  end

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context),
    do:
      ok(%{state | players: Map.delete(state.players, id), inputs: Map.delete(state.inputs, id)})

  def start(state, _settings, _context),
    do: ok(%{state | phase: :playing}, [{:start_ticking, @tick_rate}])

  def command(state, actor, :end, context) when actor == context.roster.host_id,
    do: ok(%{state | phase: :ended})

  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster),
    do: %{phase: state.phase, viewer_id: viewer, host_id: roster.host_id}

  def input(state, id, input) when is_map_key(state.players, id),
    do: %{state | inputs: Map.update(state.inputs, id, [input], &[input | &1])}

  def input(state, _id, _input), do: state

  def tick(state) do
    players =
      Map.new(state.players, fn {id, player} ->
        inputs = state.inputs |> Map.get(id, []) |> Enum.reverse()
        {id, Enum.reduce(inputs, player, &apply_input/2)}
      end)

    %{state | players: players, inputs: %{}, tick: state.tick + 1}
  end

  def frame(state) do
    %{
      tick: state.tick,
      players:
        Enum.map(state.players, fn {id, p} ->
          %{id: id, x: p.x, y: p.y, aim: p.aim, seq: p.seq}
        end)
    }
  end

  defp apply_input(input, player),
    do: %{move(player, input.move) | aim: input.aim, seq: input.seq}

  defp move(player, {0, 0}), do: player

  defp move(player, {x, y}) do
    step = @speed / @tick_rate / :math.sqrt(x * x + y * y)

    %{
      player
      | x: clamp(player.x + x * step, @radius, @width - @radius),
        y: clamp(player.y + y * step, @radius, @height - @radius)
    }
  end

  defp clamp(value, low, high), do: value |> max(low) |> min(high)

  defp ok(state, timers \\ []) do
    status = if state.phase == :ended, do: {:finished, %{}}, else: :continue
    {:ok, %{state: state, reply: :ok, timers: timers, status: status}}
  end
end
