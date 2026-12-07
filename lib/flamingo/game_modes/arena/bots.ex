defmodule Flamingo.GameModes.Arena.Bots do
  @range 160
  @reaction_ticks 8
  @wobble 0.12
  @fires false

  def new, do: %{target: nil, since: 0}

  def inputs(state) do
    decisions = Map.new(state.bots, fn {id, brain} -> {id, decide(state, id, brain)} end)

    {Map.new(decisions, fn {id, {input, _}} -> {id, [input]} end),
     Map.new(decisions, fn {id, {_, brain}} -> {id, brain} end)}
  end

  defp decide(state, id, brain) do
    me = state.players[id]

    nearest =
      state.players
      |> Map.drop(Map.keys(state.bots))
      |> Enum.filter(fn {_, p} -> is_nil(p.dead_until) end)
      |> Enum.min_by(fn {_, p} -> (p.x - me.x) ** 2 + (p.y - me.y) ** 2 end, fn -> nil end)

    case {me.dead_until, nearest} do
      {nil, {target_id, target}} ->
        brain =
          if brain.target == target_id,
            do: brain,
            else: %{target: target_id, since: state.tick}

        dx = target.x - me.x
        dy = target.y - me.y
        distance = :math.sqrt(dx * dx + dy * dy)
        move = if distance > @range, do: {dx / distance, dy / distance}, else: {0, 0}
        aim = :math.atan2(dy, dx) + @wobble * :math.sin(state.tick * 0.3 + :erlang.phash2(id))
        fire = @fires and state.tick - brain.since >= @reaction_ticks

        {%{seq: me.seq, move: move, aim: aim, fire: fire, reload: false, view_tick: state.tick},
         brain}

      _ ->
        {%{
           seq: me.seq,
           move: {0, 0},
           aim: me.aim,
           fire: false,
           reload: false,
           view_tick: state.tick
         }, new()}
    end
  end
end
