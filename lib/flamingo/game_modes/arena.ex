defmodule Flamingo.GameModes.Arena do
  alias Flamingo.GameModes.Arena.Bots

  @tick_rate 30
  @width 960
  @height 540
  @radius 14
  @speed 240
  @spawn_ring 180
  @spawns 8
  @max_bots 7

  def tick_rate, do: @tick_rate
  def max_bots, do: @max_bots

  def world,
    do: %{width: @width, height: @height, radius: @radius, speed: @speed, tick_rate: @tick_rate}

  def new, do: %{phase: :lobby, players: %{}, bots: [], inputs: %{}, tick: 0}

  def history(_result), do: nil

  def admit_member(state, %{id: id}, _context), do: ok(add_player(state, id))

  def connection_changed(state, _id, _status, _context), do: ok(state)

  def remove_member(state, id, _removed, _context),
    do:
      ok(%{state | players: Map.delete(state.players, id), inputs: Map.delete(state.inputs, id)})

  def start(state, settings, _context) do
    bots = Map.get(settings, :bots, 0)

    if bots in 0..@max_bots do
      ids = for n <- 1..bots//1, do: "bot-#{n}"
      state = Enum.reduce(ids, %{state | bots: ids}, &add_player(&2, &1))
      ok(%{state | phase: :playing}, [{:start_ticking, @tick_rate}])
    else
      {:error, :invalid_bots}
    end
  end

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
    inputs = Map.merge(state.inputs, Bots.inputs(state))

    players =
      Map.new(state.players, fn {id, player} ->
        inputs = inputs |> Map.get(id, []) |> Enum.reverse()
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

  defp add_player(state, id) do
    angle = 2 * :math.pi() * rem(map_size(state.players), @spawns) / @spawns

    spawn = %{
      x: @width / 2 + @spawn_ring * :math.cos(angle),
      y: @height / 2 + @spawn_ring * :math.sin(angle),
      aim: angle + :math.pi(),
      seq: 0
    }

    %{state | players: Map.put(state.players, id, spawn)}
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
