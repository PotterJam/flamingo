defmodule Flamingo.GameModes.ChameleonTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Chameleon
  alias Flamingo.GameModes.Chameleon.Hotel

  defp game(ids \\ ~w(a b c), bots \\ 0) do
    context = %{
      now: ~U[2026-01-01 00:00:00Z],
      actor_id: hd(ids),
      roster: %{
        host_id: hd(ids),
        player_order: ids,
        players: Map.new(ids, &{&1, %{connected: true, name: &1}})
      }
    }

    {:ok, %{state: state}} = Chameleon.start(Chameleon.new(), %{seed: 1, bots: bots}, context)
    {state, context}
  end

  defp move(pos, pitch, yaw \\ 0) do
    {:draw, %{kind: :move, pos: pos, pose: "stand", pitch: pitch, yaw: yaw, moving: false}}
  end

  test "an inverted hider must fit above the floor and an upright one below the ceiling" do
    {state, ctx} = game()
    [_, hider, _] = state.seekers
    assert :ignored = Chameleon.command(state, hider, move([0, 0, 10], -3.08), ctx)
    assert :ignored = Chameleon.command(state, hider, move([0, 3.4, 10], 0), ctx)
    assert {:ok, _} = Chameleon.command(state, hider, move([0, 0.72, 10], -3.08), ctx)
    assert {:ok, _} = Chameleon.command(state, hider, move([0, 3.4, 10], 3.14), ctx)
  end

  test "a correctly aimed tag works through the doorway but not the adjacent wall" do
    {state, ctx} = game()
    [seeker, hider, _] = state.seekers
    {:ok, %{state: hall}} = Chameleon.command(state, hider, move([0, 1.35, -2], 0), ctx)
    {:ok, %{state: seek}} = Chameleon.timeout(hall, :hide, ctx)
    shot = {:tag, hider, [0, 1.7, -2]}
    assert {:ok, %{reply: :miss}} = Chameleon.command(seek, seeker, shot, ctx)
    {:ok, %{state: aimed}} = Chameleon.command(seek, seeker, move([0, 0, 6], 0, 3.14), ctx)
    assert {:ok, %{reply: {:found, ^hider}}} = Chameleon.command(aimed, seeker, shot, ctx)

    {:ok, %{state: hidden}} = Chameleon.command(aimed, hider, move([3, 1.35, -2], 0), ctx)

    {:ok, %{state: aimed}} =
      Chameleon.command(hidden, seeker, move([0, 0, 6], 0, :math.atan2(3, -8)), ctx)

    assert {:ok, %{reply: :miss}} =
             Chameleon.command(aimed, seeker, {:tag, hider, [3, 1.7, -2]}, ctx)
  end

  test "misses shorten the hunt without reducing survivors' points" do
    {state, ctx} = game()
    [seeker, a, b] = state.seekers
    {:ok, %{state: seek}} = Chameleon.timeout(state, :hide, ctx)
    shot = {:tag, "miss", [0, 1.7, 10]}
    {:ok, %{state: first}} = Chameleon.command(seek, seeker, shot, ctx)
    assert :ignored = Chameleon.command(first, seeker, shot, ctx)

    final =
      Enum.reduce(1..26, first, fn n, acc ->
        {:ok, %{state: next}} =
          Chameleon.command(acc, seeker, shot, %{
            ctx
            | now: DateTime.add(ctx.now, n * 450, :millisecond)
          })

        next
      end)

    assert %{phase: :reveal, scores: %{^a => 280, ^b => 280, ^seeker => 0}} = final
  end

  test "a departed seeker is skipped even if they leave during reveal" do
    {state, ctx} = game()
    [_, leaving, next] = state.seekers
    {:ok, %{state: seek}} = Chameleon.timeout(state, :hide, ctx)
    {:ok, %{state: reveal}} = Chameleon.timeout(seek, :seek, ctx)
    {:ok, %{state: reduced}} = Chameleon.remove_member(reveal, leaving, %{}, ctx)

    assert {:ok, %{state: %{phase: :hide, round: 2, rounds: 2, seeker_id: ^next}}} =
             Chameleon.timeout(reduced, :reveal, ctx)

    offline = put_in(ctx.roster.players[leaving].connected, false)
    assert {:ok, %{state: %{seeker_id: ^next}}} = Chameleon.timeout(reveal, :reveal, offline)
  end

  test "the same bot takes longer to find a hider painted to match the lobby floor" do
    {game, ctx} = game(["a"], 1)
    {:ok, %{state: seek}} = Chameleon.timeout(game, :hide, ctx)
    {:ok, %{state: reveal}} = Chameleon.timeout(seek, :seek, ctx)
    {:ok, %{state: hide}} = Chameleon.timeout(reveal, :reveal, ctx)
    floor = Enum.find(hide.scene.rooms, &(&1.name == "lobby")).floor

    [matched, bright] =
      for color <- [floor, "#ff0099"] do
        paint = %{
          kind: :paint,
          ops: [{color, Enum.to_list(0..(Chameleon.face_count() - 1))}],
          clear: true
        }

        {:ok, %{state: painted}} = Chameleon.command(hide, "a", {:draw, paint}, ctx)
        {:ok, %{state: seek}} = Chameleon.timeout(painted, :hide, ctx)

        Enum.reduce_while(1..300, seek, fn n, state ->
          tick = %{ctx | now: DateTime.add(ctx.now, n * 300, :millisecond)}
          {:ok, %{state: next}} = Chameleon.timeout(state, :bot_step, tick)
          if next.phase == :reveal, do: {:halt, n}, else: {:cont, next}
        end)
        |> then(fn result -> if is_integer(result), do: result, else: 301 end)
      end

    assert matched > bright
  end

  test "the desk blocks sight at floor level and supplies the backdrop above it" do
    scene = Hotel.build(1)
    eye = [-3.5, 1.7, 6]
    refute Hotel.clear?(scene, eye, [-3.5, 0.35, 1.6], ["desk"])
    assert Hotel.clear?(scene, eye, [-3.5, 1.5, 1.6], ["desk"])
    assert "#f472b6" in Hotel.background(scene, eye, [-3.5, 0.8, 3.4])
  end
end
