defmodule Flamingo.RoomServerTest do
  use ExUnit.Case, async: true

  import Flamingo.TestAssertions

  alias Flamingo.Rooms
  alias Flamingo.Room.Members
  alias Flamingo.RoomSupervisor

  setup do
    room_id = "test-#{System.unique_integer([:positive])}"
    {:ok, ^room_id} = RoomSupervisor.start_room(room_id)
    %{room_id: room_id}
  end

  defp resume_token_for(_state, seat_id), do: Process.get({:resume_token, seat_id})

  defp room_snapshot(room_id) do
    snapshots =
      for {{:player, token}, _pid} <- Process.get() do
        {:ok, snapshot} = as_player(token, fn -> Rooms.snapshot(room_id) end)
        snapshot
      end

    {:ok, Enum.find(snapshots, List.first(snapshots), &(Map.get(&1, :word_choices, []) != []))}
  end

  defp room_pid(room_id), do: :global.whereis_name({:flamingo_room, room_id})
  defp runtime_state(room_id), do: :sys.get_state(room_pid(room_id))

  defp connection_count(state, player_id) do
    Enum.count(state.connections, fn {_pid, connection} ->
      connection.player_id == player_id
    end)
  end

  defp join_connected(room_id, player_name, avatar \\ Flamingo.Avatar.default()) do
    parent = self()
    child_id = {:player, make_ref()}

    pid =
      start_supervised!(
        Supervisor.child_spec(
          {Task, fn -> join_player(parent, room_id, player_name, avatar) end},
          id: child_id
        )
      )

    assert_receive {:player_connected, ^pid, {:ok, resume_token, snapshot}}
    Process.put({:player, resume_token}, pid)
    Process.put({:player_child, resume_token}, child_id)
    Process.put({:resume_token, snapshot.viewer_id}, resume_token)
    {:ok, resume_token, snapshot}
  end

  defp join_player(parent, room_id, player_name, avatar) do
    result =
      with {:ok, resume_token, _snapshot} <- Rooms.join(room_id, player_name, avatar),
           {:ok, snapshot} <- Rooms.connect(room_id, resume_token) do
        {:ok, resume_token, snapshot}
      end

    send(parent, {:player_connected, self(), result})
    player_loop(parent)
  end

  defp player_loop(parent) do
    receive do
      {:call, caller, ref, operation} ->
        send(caller, {ref, operation.()})
        player_loop(parent)

      {:room_snapshot, snapshot} ->
        send(parent, {:room_snapshot, snapshot})
        player_loop(parent)

      {:draw_event, event} ->
        send(parent, {:draw_event, self(), event})
        player_loop(parent)
    end
  end

  defp as_player(resume_token, operation) do
    pid = Process.get({:player, resume_token})
    ref = make_ref()
    send(pid, {:call, self(), ref, operation})
    assert_receive {^ref, result}
    result
  end

  defp snapshot_as(room_id, token), do: as_player(token, fn -> Rooms.snapshot(room_id) end)

  defp start_game_as(room_id, token, settings),
    do: as_player(token, fn -> Flamingo.TestGames.start_game(room_id, settings) end)

  defp select_word_as(room_id, token, word),
    do: as_player(token, fn -> Rooms.select_word(room_id, word) end)

  defp guess_as(room_id, token, guess),
    do: as_player(token, fn -> Rooms.guess(room_id, guess) end)

  defp command_as(room_id, token, command),
    do: as_player(token, fn -> Rooms.command(room_id, command) end)

  defp draw_event_as(room_id, token, event),
    do: as_player(token, fn -> Rooms.draw_event(room_id, event) end)

  defp leave_as(room_id, token), do: as_player(token, fn -> Rooms.leave(room_id) end)

  defp start_mode_vote_as(room_id, token),
    do: as_player(token, fn -> Rooms.start_mode_vote(room_id) end)

  defp vote_mode_as(room_id, token, mode),
    do: as_player(token, fn -> Rooms.vote_mode(room_id, mode) end)

  defp end_mode_vote(room_id),
    do: send(room_pid(room_id), {:mode_vote_end, runtime_state(room_id).mode_vote.ref})

  defp start_connection(room_id, resume_token) do
    parent = self()
    child_id = make_ref()

    pid =
      start_supervised!(
        Supervisor.child_spec(
          {Task,
           fn ->
             send(parent, {:connected, self(), Rooms.connect(room_id, resume_token)})
             connection_loop(parent)
           end},
          id: child_id
        )
      )

    assert_receive {:connected, ^pid, {:ok, snapshot}}
    {child_id, pid, snapshot}
  end

  defp connection_loop(parent) do
    receive do
      {:draw_event, event} ->
        send(parent, {:draw_event, self(), event})
        connection_loop(parent)

      :stop ->
        :ok
    end
  end

  defp flush_room_snapshots do
    receive do
      {:room_snapshot, _snapshot} -> flush_room_snapshots()
    after
      0 -> :ok
    end
  end

  defp receive_room_snapshots(player_ids, phase, snapshots \\ %{}) do
    if map_size(snapshots) == length(player_ids) do
      snapshots
    else
      assert_receive {:room_snapshot, snapshot}

      snapshots =
        if snapshot.phase == phase and snapshot.viewer_id in player_ids do
          Map.put(snapshots, snapshot.viewer_id, snapshot)
        else
          snapshots
        end

      receive_room_snapshots(player_ids, phase, snapshots)
    end
  end

  defp start_playing(room_id, settings \\ %{round_count: 1, turn_length: 30}) do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")
    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    :ok = start_game_as(room_id, p1_token, settings)
    {:ok, state} = room_snapshot(room_id)
    word = List.first(state.word_choices)
    :ok = select_word_as(room_id, Map.fetch!(resume_tokens, state.drawer_id), word)
    {:ok, state} = room_snapshot(room_id)
    {p1, p2, word, state}
  end

  test "Scribble replay clears scores and drawings", %{room_id: room_id} do
    {alice, bob, word, state} = start_playing(room_id)
    host = resume_token_for(state, alice)
    guest = resume_token_for(state, bob)
    :correct = guess_as(room_id, guest, word)
    expire_phase(room_id)
    expire_phase(room_id)
    :ok = draw_event_as(room_id, guest, %{"event_type" => "clear"})
    for _ <- 1..2, do: expire_phase(room_id)

    :ok = as_player(host, fn -> Rooms.return_to_lobby(room_id) end)
    :ok = start_game_as(room_id, host, %{})

    assert_fields(runtime_state(room_id).game, %{
      scores: %{alice => 0, bob => 0},
      current_drawing: [],
      final_drawings: []
    })
  end

  test "Telephone replay clears chains and votes", %{room_id: room_id} do
    {:ok, host, _} = join_connected(room_id, "Alice")
    {:ok, _guest, _} = join_connected(room_id, "Bob")
    :ok = start_game_as(room_id, host, %{game_mode: :telephone})
    for _ <- 1..3, do: expire_phase(room_id)
    :ok = command_as(room_id, host, :start_reveal)
    :ok = command_as(room_id, host, :advance_reveal)
    {:ok, revealed} = snapshot_as(room_id, host)
    drawing = List.last(revealed.reveal.chain.entries)
    :ok = command_as(room_id, host, {:vote, :worst_drawing, drawing.id})
    for _ <- 1..5, do: command_as(room_id, host, :advance_reveal)

    :ok = as_player(host, fn -> Rooms.return_to_lobby(room_id) end)
    :ok = start_game_as(room_id, host, %{game_mode: :telephone})

    assert_fields(runtime_state(room_id).game, %{chains: [], votes: %{}, awards: %{}})
  end

  test "a previous game's timer cannot advance a replay", %{room_id: room_id} do
    {:ok, host, _} = join_connected(room_id, "Alice")
    {:ok, _guest, _} = join_connected(room_id, "Bob")
    :ok = start_game_as(room_id, host, %{round_count: 1})
    old_timer = runtime_state(room_id).phase_timer
    for _ <- 1..6, do: expire_phase(room_id)
    :ok = as_player(host, fn -> Rooms.return_to_lobby(room_id) end)
    :ok = start_game_as(room_id, host, %{})
    {:ok, before} = snapshot_as(room_id, host)

    send(room_pid(room_id), {:game_timeout, :phase, old_timer.key, old_timer.generation})
    _ = :sys.get_state(room_pid(room_id))

    assert {:ok, ^before} = snapshot_as(room_id, host)
  end

  test "return to lobby cannot cancel a running game", %{room_id: room_id} do
    {alice, _bob, _word, state} = start_playing(room_id)
    host = resume_token_for(state, alice)
    {:ok, before} = snapshot_as(room_id, host)

    assert {:error, :game_not_finished} =
             as_player(host, fn -> Rooms.return_to_lobby(room_id) end)

    assert {:ok, ^before} = snapshot_as(room_id, host)
  end

  defp expire_phase(room_id) do
    timer = runtime_state(room_id).phase_timer
    send(room_pid(room_id), {:game_timeout, :phase, timer.key, timer.generation})
    _ = :sys.get_state(room_pid(room_id))
  end

  test "the current host returns results and a late spectator joins the next match", %{
    room_id: room_id
  } do
    {:ok, host, _} = join_connected(room_id, "Alice")
    {:ok, successor, %{viewer_id: bob}} = join_connected(room_id, "Bob")
    :ok = start_game_as(room_id, host, %{game_mode: :telephone})

    {:ok, late, %{viewer_id: charlie, participation: :spectator}} =
      join_connected(room_id, "Charlie")

    for _ <- 1..3, do: expire_phase(room_id)
    :ok = command_as(room_id, host, :start_reveal)
    for _ <- 1..6, do: command_as(room_id, host, :advance_reveal)
    :ok = leave_as(room_id, host)

    :ok = as_player(successor, fn -> Rooms.return_to_lobby(room_id) end)
    :ok = start_game_as(room_id, successor, %{game_mode: :telephone})
    {:ok, playing} = snapshot_as(room_id, late)

    assert_fields(playing, %{
      phase: :telephone_prompt,
      host_id: bob,
      player_order: [bob, charlie],
      participation: :active
    })
  end

  test "first player becomes host", %{room_id: room_id} do
    {:ok, _resume_token, %{viewer_id: player_id} = state} = join_connected(room_id, "Alice")
    assert state.phase == :lobby
    assert state.host_id == player_id
    assert map_size(state.players) == 1
    assert state.player_order == [player_id]
  end

  test "second player does not change host", %{room_id: room_id} do
    {:ok, _p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, _p2_token, %{viewer_id: p2} = state} = join_connected(room_id, "Bob")
    assert state.host_id == p1
    assert state.player_order == [p1, p2]
  end

  test "leave reassigns host when host leaves", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")

    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    :ok = leave_as(room_id, Map.fetch!(resume_tokens, p1))

    {:ok, state} = snapshot_as(room_id, p2_token)
    assert state.host_id == p2
    assert state.player_order == [p2]
    refute Map.has_key?(state.players, p1)
  end

  test "an empty room stops after the idle timeout unless someone joins first", %{
    room_id: room_id
  } do
    {:ok, token, _} = join_connected(room_id, "Alice")
    :ok = leave_as(room_id, token)
    stale = runtime_state(room_id).idle_timer

    join_connected(room_id, "Bob")
    send(room_pid(room_id), {:idle_shutdown, stale})
    assert %{idle_timer: nil} = runtime_state(room_id)

    pid = room_pid(room_id)
    ref = Process.monitor(pid)
    :ok = leave_as(room_id, resume_token_for(nil, runtime_state(room_id).members.host_id))
    send(pid, {:idle_shutdown, runtime_state(room_id).idle_timer})
    assert_receive {:DOWN, ^ref, :process, ^pid, :normal}
  end

  test "leave does not change host when non-host leaves", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")

    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    :ok = leave_as(room_id, Map.fetch!(resume_tokens, p2))

    {:ok, state} = snapshot_as(room_id, p1_token)
    assert state.host_id == p1
  end

  test "guests can prepare the host's map without seeing private settings", %{room_id: room_id} do
    {:ok, alice, _} = join_connected(room_id, "Alice")
    {:ok, bob, _} = join_connected(room_id, "Bob")
    draft = %{"map" => "twilight_tower", "custom_words" => "penguin"}
    :ok = as_player(alice, fn -> Rooms.update_lobby(room_id, :arena, draft) end)

    assert {:ok, %{arena_map: "twilight_tower", settings_draft: draft}} =
             snapshot_as(room_id, bob)

    assert draft == %{"map" => "twilight_tower"}
  end

  test "only the host hands hosting, with its draft, to an online player in the lobby", %{
    room_id: room_id
  } do
    {:ok, alice, _} = join_connected(room_id, "Alice")
    {:ok, bob, %{viewer_id: bob_id}} = join_connected(room_id, "Bob")
    {:ok, carol, %{viewer_id: carol_id}} = join_connected(room_id, "Carol")
    {:ok, _, %{viewer_id: offline_id}} = Rooms.join(room_id, "Dave")
    draft = %{"round_count" => "2", "custom_words" => "penguin"}
    :ok = as_player(alice, fn -> Rooms.update_lobby(room_id, :classic, draft) end)

    assert {:error, :not_host} = as_player(bob, fn -> Rooms.make_host(room_id, carol_id) end)
    assert {:error, :offline} = as_player(alice, fn -> Rooms.make_host(room_id, offline_id) end)
    assert :ok = as_player(alice, fn -> Rooms.make_host(room_id, bob_id) end)

    assert {:ok, %{host_id: ^bob_id, settings_draft: ^draft}} = snapshot_as(room_id, bob)

    assert {:ok, %{host_id: ^bob_id, settings_draft: former_host_draft}} =
             snapshot_as(room_id, alice)

    assert former_host_draft == %{"round_count" => "2"}
    assert {:error, :not_host} = as_player(alice, fn -> Rooms.make_host(room_id, carol_id) end)

    :ok = start_game_as(room_id, bob, %{})

    assert {:error, :game_in_progress} =
             as_player(bob, fn -> Rooms.make_host(room_id, carol_id) end)

    assert {:ok, %{host_id: ^bob_id}} = snapshot_as(room_id, carol)
  end

  test "start_game fails if not host", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")
    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    assert {:error, :not_host} =
             start_game_as(room_id, Map.fetch!(resume_tokens, p2), %{})
  end

  test "start_game fails with fewer than 2 players", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    resume_tokens = %{p1 => p1_token}

    assert {:error, :not_enough_players} =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{})
  end

  test "start_game fails with invalid round_count", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")
    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    assert {:error, :invalid_round_count} =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{round_count: 0})

    assert {:error, :invalid_round_count} =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{round_count: 6})
  end

  test "a mode vote picks the most voted mode among players still in the room", %{
    room_id: room_id
  } do
    [{host, host_id}, {bob, bob_id}, {cara, _}, {drew, drew_id}, {eve, _}] =
      for name <- ~w(Alice Bob Cara Drew Eve) do
        {:ok, token, %{viewer_id: id}} = join_connected(room_id, name)
        {token, id}
      end

    assert {:error, :not_host} = start_mode_vote_as(room_id, bob)
    assert {:error, :no_vote} = vote_mode_as(room_id, bob, :telephone)
    assert :ok = start_mode_vote_as(room_id, host)
    assert {:error, :vote_in_progress} = start_mode_vote_as(room_id, host)
    assert {:error, :vote_in_progress} = start_game_as(room_id, host, %{})

    for {token, mode} <- [
          {host, :telephone},
          {bob, :classic},
          {cara, :classic},
          {drew, :classic},
          {drew, :telephone},
          {eve, :classic}
        ],
        do: :ok = vote_mode_as(room_id, token, mode)

    :ok = leave_as(room_id, cara)
    :ok = leave_as(room_id, eve)

    assert {:ok, %{mode_vote: %{voters: voters, ballot: :telephone}}} =
             snapshot_as(room_id, drew)

    assert voters == %{telephone: Enum.sort([host_id, drew_id]), classic: [bob_id]}

    end_mode_vote(room_id)
    assert {:ok, %{game_mode: :telephone, mode_vote: nil}} = snapshot_as(room_id, bob)
  end

  test "a mode vote keeps the mode when nobody votes and breaks ties at random", %{
    room_id: room_id
  } do
    {:ok, host, _} = join_connected(room_id, "Alice")
    {:ok, bob, _} = join_connected(room_id, "Bob")
    :ok = as_player(host, fn -> Rooms.update_lobby(room_id, :teams, %{}) end)

    :ok = start_mode_vote_as(room_id, host)
    end_mode_vote(room_id)
    assert {:ok, %{game_mode: :teams}} = snapshot_as(room_id, bob)

    winners =
      for _ <- 1..20, into: MapSet.new() do
        :ok = start_mode_vote_as(room_id, host)
        :ok = vote_mode_as(room_id, host, :classic)
        :ok = vote_mode_as(room_id, bob, :telephone)
        end_mode_vote(room_id)
        {:ok, snapshot} = snapshot_as(room_id, bob)
        snapshot.game_mode
      end

    assert MapSet.new([:classic, :telephone]) == winners
  end

  test "rejected shared settings leave the lobby ready for a valid start", %{room_id: room_id} do
    {:ok, host_token, _snapshot} = join_connected(room_id, "Alice")
    {:ok, _player_token, _snapshot} = join_connected(room_id, "Bob")

    {:ok, before} = snapshot_as(room_id, host_token)

    assert {:error, :invalid_turn_length} =
             start_game_as(room_id, host_token, %{round_count: 1, turn_length: 14})

    assert {:ok, ^before} = snapshot_as(room_id, host_token)
    assert :ok = start_game_as(room_id, host_token, %{round_count: 3, turn_length: 90})
    assert {:ok, %{phase: :word_choice, turn_length: 90}} = snapshot_as(room_id, host_token)
  end

  test "start_game enters word choice", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")

    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    assert :ok =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{
               round_count: 2,
               turn_length: 45
             })

    {:ok, state} = room_snapshot(room_id)
    assert state.phase == :word_choice
    assert state.round_count == 2
    assert state.turn_length == 45
    assert length(state.word_choices) == 3
  end

  test "snapshot projects word choices and words for the requesting player", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")
    {:ok, p3_token, %{viewer_id: p3}} = join_connected(room_id, "Charlie")

    resume_tokens = %{p1 => p1_token, p2 => p2_token, p3 => p3_token}

    :ok =
      start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{
        custom_words: ["secret", "other", "third"],
        round_count: 1,
        turn_length: 30
      })

    {:ok, state} = room_snapshot(room_id)
    drawer_id = state.drawer_id
    guesser_ids = Enum.reject([p1, p2, p3], &(&1 == drawer_id))
    [first_guesser_id, second_guesser_id] = guesser_ids

    {:ok, drawer_snapshot} = snapshot_as(room_id, Map.fetch!(resume_tokens, drawer_id))

    {:ok, guesser_snapshot} =
      snapshot_as(room_id, Map.fetch!(resume_tokens, first_guesser_id))

    assert drawer_snapshot.mode == :scribble
    assert drawer_snapshot.word_choices == state.word_choices
    assert guesser_snapshot.word_choices == []
    refute Map.has_key?(guesser_snapshot, :phase_timer_ref)
    refute Map.has_key?(guesser_snapshot, :used_words)

    word = List.first(state.word_choices)
    :ok = select_word_as(room_id, Map.fetch!(resume_tokens, drawer_id), word)

    {:ok, drawer_snapshot} = snapshot_as(room_id, Map.fetch!(resume_tokens, drawer_id))

    {:ok, hidden_snapshot} =
      snapshot_as(room_id, Map.fetch!(resume_tokens, second_guesser_id))

    assert drawer_snapshot.word == word
    assert drawer_snapshot.word_visible?
    assert hidden_snapshot.word == String.replace(word, ~r/[^ ]/u, "_")
    refute hidden_snapshot.word_visible?

    assert :correct = guess_as(room_id, Map.fetch!(resume_tokens, first_guesser_id), word)

    {:ok, correct_guesser_snapshot} =
      snapshot_as(room_id, Map.fetch!(resume_tokens, first_guesser_id))

    {:ok, still_hidden_snapshot} =
      snapshot_as(room_id, Map.fetch!(resume_tokens, second_guesser_id))

    assert correct_guesser_snapshot.word == word
    assert correct_guesser_snapshot.word_visible?
    refute still_hidden_snapshot.word_visible?

    assert p2 in guesser_ids
    assert p3 in guesser_ids
  end

  test "direct notifications do not share secret projections", %{
    room_id: room_id
  } do
    {:ok, alice_token, %{viewer_id: alice}} = join_connected(room_id, "Alice")
    {:ok, bob_token, %{viewer_id: bob}} = join_connected(room_id, "Bob")
    tokens = %{alice => alice_token, bob => bob_token}
    flush_room_snapshots()

    :ok =
      start_game_as(room_id, alice_token, %{
        custom_words: ["secret", "other", "third"]
      })

    snapshots = receive_room_snapshots([alice, bob], :word_choice)

    {:ok, state} = room_snapshot(room_id)
    drawer_id = state.drawer_id
    guesser_id = if drawer_id == alice, do: bob, else: alice

    assert Map.fetch!(snapshots, drawer_id).word_choices == state.word_choices
    assert Map.fetch!(snapshots, guesser_id).word_choices == []

    flush_room_snapshots()
    word = List.first(state.word_choices)
    :ok = select_word_as(room_id, Map.fetch!(tokens, drawer_id), word)

    snapshots = receive_room_snapshots([alice, bob], :playing)

    assert Map.fetch!(snapshots, drawer_id).word == word
    assert Map.fetch!(snapshots, drawer_id).word_visible?
    refute Map.fetch!(snapshots, guesser_id).word_visible?
    refute Map.fetch!(snapshots, guesser_id).word == word
  end

  test "drawing operations send ordered deltas without full snapshots", %{room_id: room_id} do
    {p1, p2, _word, state} = start_playing(room_id)
    drawer = state.drawer_id
    guesser = if drawer == p1, do: p2, else: p1
    drawer_token = resume_token_for(state, drawer)
    guesser_token = resume_token_for(state, guesser)
    guesser_pid = Process.get({:player, resume_token_for(state, guesser)})
    originating_pid = Process.get({:player, drawer_token})
    flush_room_snapshots()

    first_event = %{"event_type" => "clear"}
    second_event = %{"event_type" => "fill", "x" => 10, "y" => 20, "color" => "#000000"}

    :ok = draw_event_as(room_id, drawer_token, first_event)
    _ = :sys.get_state(room_pid(room_id))

    assert_receive {:draw_event, ^guesser_pid, ^first_event}
    refute_receive {:draw_event, ^originating_pid, _event}
    refute_receive {:room_snapshot, _snapshot}

    :ok = draw_event_as(room_id, drawer_token, second_event)
    _ = :sys.get_state(room_pid(room_id))

    assert_receive {:draw_event, ^guesser_pid, ^second_event}
    refute_receive {:room_snapshot, _snapshot}

    undo_event = %{"event_type" => "undo"}
    :ok = draw_event_as(room_id, drawer_token, undo_event)
    _ = :sys.get_state(room_pid(room_id))

    assert_receive {:draw_event, ^guesser_pid, ^undo_event}
    refute_receive {:room_snapshot, _snapshot}

    :ok = draw_event_as(room_id, guesser_token, first_event)
    _ = :sys.get_state(room_pid(room_id))

    refute_receive {:draw_event, _pid, _event}
    refute_receive {:room_snapshot, _snapshot}

    {:ok, state} = room_snapshot(room_id)
    assert state.current_drawing == [first_event]
  end

  test "co-op deltas and reconnect snapshots stay inside the drawer's team", %{room_id: room_id} do
    [{host_token, _}, {teammate_token, _}, {opponent_token, _}, {other_guesser_token, _}] =
      for name <- ["Alice", "Bob", "Cara", "Drew"] do
        {:ok, token, snapshot} = join_connected(room_id, name)
        {token, snapshot.viewer_id}
      end

    :ok =
      start_game_as(room_id, host_token, %{game_mode: :coop, custom_words: ["cat", "dog", "bird"]})

    {:ok, host} = snapshot_as(room_id, host_token)
    {:ok, opponent} = snapshot_as(room_id, opponent_token)
    assert host.word_choices != []
    assert opponent.word_choices == []
    assert opponent.word_picker_id == host.viewer_id
    assert {:error, :not_drawer} = select_word_as(room_id, opponent_token, "dog")
    :ok = select_word_as(room_id, host_token, "cat")
    {:ok, late_token, _} = join_connected(room_id, "Late")
    flush_room_snapshots()

    event = %{"event_type" => "start", "x" => 15, "y" => 27}
    :ok = draw_event_as(room_id, host_token, event)
    _ = :sys.get_state(room_pid(room_id))
    teammate_pid = Process.get({:player, teammate_token})
    assert_receive {:draw_event, ^teammate_pid, ^event}
    refute_receive {:draw_event, _, _}

    {:ok, teammate} = snapshot_as(room_id, teammate_token)
    {:ok, opponent} = snapshot_as(room_id, other_guesser_token)
    {:ok, late} = snapshot_as(room_id, late_token)
    assert teammate.current_drawing == [event]
    assert teammate.word == "___"
    assert opponent.current_drawing == []
    assert late.current_drawing == []
    assert late.word == nil
    {_child_id, _pid, resumed} = start_connection(room_id, teammate_token)
    assert resumed.current_drawing == [event]
    assert resumed.teams == teammate.teams
    assert :correct = guess_as(room_id, teammate_token, "cat")
    {:ok, opponent} = snapshot_as(room_id, other_guesser_token)
    assert opponent.can_guess?
    assert opponent.team_scores == %{1 => 400, 2 => 0}
  end

  test "a co-op team survives a member refreshing mid-race", %{room_id: room_id} do
    [{host_token, _}, {teammate_token, _}, _, _] =
      for name <- ["Alice", "Bob", "Cara", "Drew"] do
        {:ok, token, snapshot} = join_connected(room_id, name)
        {token, snapshot.viewer_id}
      end

    :ok =
      start_game_as(room_id, host_token, %{game_mode: :coop, custom_words: ["cat", "dog", "bird"]})

    :ok = select_word_as(room_id, host_token, "cat")

    stop_supervised!(Process.get({:player_child, teammate_token}))
    {_child_id, _pid, resumed} = start_connection(room_id, teammate_token)
    assert resumed.phase == :playing
    refute resumed.team_finished?
    assert resumed.can_guess?
  end

  test "telephone dispatches private drawings and advances when drawing time expires", %{
    room_id: room_id
  } do
    {:ok, alice_token, %{viewer_id: alice}} = join_connected(room_id, "Alice")
    {:ok, bob_token, %{viewer_id: bob}} = join_connected(room_id, "Bob")

    assert :ok =
             start_game_as(room_id, alice_token, %{
               game_mode: :telephone,
               turn_length: 30,
               custom_words: ["cat", "dog"]
             })

    {:ok, alice_snapshot} = snapshot_as(room_id, alice_token)
    {:ok, bob_snapshot} = snapshot_as(room_id, bob_token)
    assert alice_snapshot.mode == :telephone
    assert alice_snapshot.phase == :telephone_prompt
    assert alice_snapshot.prompt_choices != []
    assert bob_snapshot.prompt_choices != []

    assert :ok =
             command_as(
               room_id,
               alice_token,
               {:select_prompt, List.first(alice_snapshot.prompt_choices)}
             )

    assert :ok =
             command_as(
               room_id,
               bob_token,
               {:select_prompt, List.first(bob_snapshot.prompt_choices)}
             )

    {:ok, alice_snapshot} = snapshot_as(room_id, alice_token)
    {:ok, bob_snapshot} = snapshot_as(room_id, bob_token)
    assert alice_snapshot.phase == :telephone_draw
    assert alice_snapshot.assignment.chain_id != bob_snapshot.assignment.chain_id

    timer_generation = runtime_state(room_id).phase_timer.generation

    assert {:error, :game_in_progress} =
             start_game_as(room_id, alice_token, %{game_mode: :classic})

    assert runtime_state(room_id).game_module == Flamingo.GameModes.Telephone
    assert runtime_state(room_id).phase_timer.generation == timer_generation

    flush_room_snapshots()
    event = %{"event_type" => "clear"}
    :ok = draw_event_as(room_id, alice_token, event)
    _ = :sys.get_state(room_pid(room_id))

    bob_pid = Process.get({:player, bob_token})
    refute_receive {:draw_event, ^bob_pid, _event}

    assert snapshot_as(room_id, alice_token)
           |> elem(1)
           |> Map.fetch!(:assignment)
           |> Map.fetch!(:current_drawing) == [event]

    assert bob not in alice_snapshot.submitted_ids
    assert alice not in alice_snapshot.submitted_ids

    assert {:error, :invalid_command} = command_as(room_id, alice_token, :submit_drawing)

    timer = runtime_state(room_id).phase_timer
    send(room_pid(room_id), {:game_timeout, :phase, timer.key, timer.generation})
    _ = :sys.get_state(room_pid(room_id))

    {:ok, next_snapshot} = snapshot_as(room_id, alice_token)
    assert next_snapshot.phase == :telephone_guess
    assert next_snapshot.assignment.source.type == :drawing
  end

  test "a duplicate drawer connection receives deltas and a reconnect baseline", %{
    room_id: room_id
  } do
    {p1, p2, _word, state} = start_playing(room_id)
    drawer = state.drawer_id
    guesser = if drawer == p1, do: p2, else: p1
    drawer_token = resume_token_for(state, drawer)
    guesser_pid = Process.get({:player, resume_token_for(state, guesser)})
    originating_pid = Process.get({:player, drawer_token})
    first_event = %{"event_type" => "clear"}

    :ok = draw_event_as(room_id, drawer_token, first_event)
    _ = :sys.get_state(room_pid(room_id))
    assert_receive {:draw_event, ^guesser_pid, ^first_event}

    {_connection_id, duplicate_pid, snapshot} = start_connection(room_id, drawer_token)
    assert snapshot.current_drawing == [first_event]
    flush_room_snapshots()

    second_event = %{"event_type" => "fill", "x" => 10, "y" => 20, "color" => "#000000"}
    :ok = draw_event_as(room_id, drawer_token, second_event)
    _ = :sys.get_state(room_pid(room_id))

    assert_receive {:draw_event, ^duplicate_pid, ^second_event}
    assert_receive {:draw_event, ^guesser_pid, ^second_event}
    refute_receive {:draw_event, ^originating_pid, _event}
  end

  test "rejected commands and stale timers do not notify connections", %{room_id: room_id} do
    {:ok, alice_token, _snapshot} = join_connected(room_id, "Alice")

    assert {:error, :not_enough_players} = start_game_as(room_id, alice_token, %{})
    refute_receive {:room_snapshot, _snapshot}

    send(room_pid(room_id), {:game_timeout, :phase, :word_choice, make_ref()})
    _ = :sys.get_state(room_pid(room_id))

    refute_receive {:room_snapshot, _snapshot}
  end

  test "an active game cannot be restarted even in the same mode", %{room_id: room_id} do
    {:ok, alice_token, _snapshot} = join_connected(room_id, "Alice")
    {:ok, _bob_token, _snapshot} = join_connected(room_id, "Bob")

    :ok = start_game_as(room_id, alice_token, %{})
    first_generation = runtime_state(room_id).phase_timer.generation

    assert {:error, :game_in_progress} = start_game_as(room_id, alice_token, %{})
    current_generation = runtime_state(room_id).phase_timer.generation
    assert current_generation == first_generation
    {:ok, _snapshot} = room_snapshot(room_id)
    flush_room_snapshots()

    send(room_pid(room_id), {:game_timeout, :phase, :word_choice, make_ref()})
    _ = :sys.get_state(room_pid(room_id))

    assert runtime_state(room_id).phase_timer.generation == current_generation
    {:ok, snapshot} = room_snapshot(room_id)
    assert snapshot.phase == :word_choice
    refute_receive {:room_snapshot, _snapshot}
  end

  test "hint timers execute, reschedule, and cancel on reveal", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id, %{round_count: 1, turn_length: 15})
    guesser = if state.drawer_id == p1, do: p2, else: p1
    first_generation = runtime_state(room_id).hint_timer.generation
    flush_room_snapshots()

    send(room_pid(room_id), {:game_timeout, :hint, :reveal_hint, first_generation})
    _ = :sys.get_state(room_pid(room_id))

    assert_receive {:room_snapshot, %{revealed_indices: [_]}}
    next_generation = runtime_state(room_id).hint_timer.generation
    refute next_generation == first_generation

    assert :correct = guess_as(room_id, resume_token_for(state, guesser), word)
    assert runtime_state(room_id).hint_timer == nil
  end

  test "snapshot rejects an unregistered caller", %{room_id: room_id} do
    assert {:error, :not_found} = Rooms.snapshot(room_id)
  end

  test "join separates the opaque credential from the public seat identity", %{room_id: room_id} do
    {:ok, seat_id_token, %{viewer_id: seat_id} = snapshot} = join_connected(room_id, "Alice")
    token = seat_id_token

    assert is_binary(token)
    assert byte_size(token) >= 32
    refute token == seat_id
    refute inspect(snapshot) =~ token
    refute Map.has_key?(snapshot, :resume_tokens)
  end

  test "unregistered callers cannot inspect or mutate a game", %{room_id: room_id} do
    {:ok, _alice_token, %{viewer_id: alice, host_id: alice}} = join_connected(room_id, "Alice")
    {:ok, _bob_token, _bob_snapshot} = join_connected(room_id, "Bob")

    assert {:error, :not_found} = Rooms.snapshot(room_id)
    assert {:error, :not_found} = Flamingo.TestGames.start_game(room_id, %{})
    assert {:error, :not_found} = Rooms.select_word(room_id, "cat")
    assert {:error, :not_found} = Rooms.guess(room_id, "cat")

    {:ok, before_draw} = room_snapshot(room_id)
    :ok = Rooms.draw_event(room_id, %{"event_type" => "clear"})
    _ = :sys.get_state(room_pid(room_id))
    assert {:ok, ^before_draw} = room_snapshot(room_id)
  end

  test "resume tokens resolve only their own seat and cannot borrow authorization", %{
    room_id: room_id
  } do
    {:ok, alice_token, %{viewer_id: alice}} = join_connected(room_id, "Alice")
    {:ok, bob_token, %{viewer_id: bob}} = join_connected(room_id, "Bob")

    assert {:ok, %{viewer_id: ^alice}} = snapshot_as(room_id, alice_token)

    assert {:ok, %{viewer_id: ^bob}} = snapshot_as(room_id, bob_token)
    assert {:error, :not_host} = start_game_as(room_id, bob_token, %{})

    :ok = start_game_as(room_id, alice_token, %{})
    {:ok, state} = room_snapshot(room_id)
    word = List.first(state.word_choices)

    if state.drawer_id == alice do
      assert {:error, :not_drawer} =
               select_word_as(room_id, bob_token, word)
    end
  end

  test "permanent lobby removal invalidates the removed credential", %{room_id: room_id} do
    {:ok, alice_token, %{viewer_id: alice}} = join_connected(room_id, "Alice")
    token = alice_token

    resume_tokens = %{alice => alice_token}

    :ok = leave_as(room_id, Map.fetch!(resume_tokens, alice))

    assert {:error, :not_found} = snapshot_as(room_id, token)
    assert {:error, :not_found} = Rooms.connect(room_id, token)
  end

  test "start_game uses custom words exclusively", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")
    custom_words = ["orbital llama", "velvet cactus", "disco teapot"]

    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    assert :ok =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{
               custom_words: custom_words
             })

    {:ok, state} = room_snapshot(room_id)
    assert state.custom_words == custom_words
    assert Enum.sort(state.word_choices) == Enum.sort(custom_words)
  end

  test "start_game can include deduplicated default words with custom words", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, p2_token, %{viewer_id: p2}} = join_connected(room_id, "Bob")

    resume_tokens = %{p1 => p1_token, p2 => p2_token}

    assert :ok =
             start_game_as(room_id, Map.fetch!(resume_tokens, p1), %{
               custom_words: ["apple", "orbital llama"],
               include_default_words: true
             })

    {:ok, state} = room_snapshot(room_id)

    assert state.include_default_words
    assert state.custom_words == ["apple", "orbital llama"]
    assert length(state.word_choices) == 3
  end

  test "start_game uses the selected built-in word list", %{room_id: room_id} do
    {:ok, p1_token, %{viewer_id: p1}} = join_connected(room_id, "Alice")
    {:ok, _p2_token, _p2_snapshot} = join_connected(room_id, "Bob")

    assert :ok = start_game_as(room_id, p1_token, %{word_list: :films})

    {:ok, state} = room_snapshot(room_id)
    film_words = File.read!("priv/words/films.txt") |> String.split("\n", trim: true)

    assert state.word_list == :films
    assert Enum.all?(state.word_choices, &(&1 in film_words))

    {:ok, host_snapshot} = snapshot_as(room_id, p1_token)
    assert host_snapshot.viewer_id == p1
    assert host_snapshot.word_list == :films
  end

  test "telephone uses the selected built-in word list", %{room_id: room_id} do
    {:ok, host_token, _host_snapshot} = join_connected(room_id, "Alice")
    {:ok, player_token, _player_snapshot} = join_connected(room_id, "Bob")

    assert :ok =
             start_game_as(room_id, host_token, %{game_mode: :telephone, word_list: :films})

    {:ok, host_snapshot} = snapshot_as(room_id, host_token)
    {:ok, player_snapshot} = snapshot_as(room_id, player_token)
    film_words = File.read!("priv/words/films.txt") |> String.split("\n", trim: true)

    assert host_snapshot.word_list == :films
    assert player_snapshot.word_list == :films
    assert Enum.all?(host_snapshot.prompt_choices, &(&1 in film_words))
    assert Enum.all?(player_snapshot.prompt_choices, &(&1 in film_words))
  end

  test "join returns not_found for nonexistent room" do
    assert {:error, :not_found} = Rooms.join("no-such-room", "Alice")
  end

  test "connect succeeds for an existing player", %{room_id: room_id} do
    {:ok, player_id_token, %{viewer_id: player_id}} = join_connected(room_id, "Alice")
    resume_tokens = %{player_id => player_id_token}

    {:ok, state} = Rooms.connect(room_id, Map.fetch!(resume_tokens, player_id))
    assert Map.has_key?(state.players, player_id)
  end

  test "connect fails for an unknown credential", %{room_id: room_id} do
    assert {:error, :not_found} = Rooms.connect(room_id, "nonexistent")
  end

  test "join remains offline until its first connection", %{room_id: room_id} do
    {:ok, resume_token, %{viewer_id: seat_id} = snapshot} = Rooms.join(room_id, "Alice")

    refute Map.fetch!(snapshot.players, seat_id).connected

    assert {:ok, connected_snapshot} = Rooms.connect(room_id, resume_token)
    assert Map.fetch!(connected_snapshot.players, seat_id).connected
  end

  test "a seat that never connects expires like a dropped one", %{room_id: room_id} do
    {:ok, _token, _} = join_connected(room_id, "Alice")
    {:ok, _token, %{viewer_id: ghost}} = Rooms.join(room_id, "Ghost")

    grace = Map.fetch!(runtime_state(room_id).disconnect_timers, ghost)
    send(room_pid(room_id), {:remove_player, ghost, grace})
    refute ghost in Members.ordered_ids(runtime_state(room_id).members)
  end

  test "join cuts names to the length the form allows", %{room_id: room_id} do
    {:ok, _token, snapshot} = Rooms.join(room_id, String.duplicate("é", 300))
    assert snapshot.players[snapshot.viewer_id].name == String.duplicate("é", 20)
  end

  test "closing one of two connections leaves the seat online", %{room_id: room_id} do
    {:ok, resume_token, %{viewer_id: seat_id}} = Rooms.join(room_id, "Alice")
    {first_id, _first_pid, _snapshot} = start_connection(room_id, resume_token)
    {_second_id, _second_pid, _snapshot} = start_connection(room_id, resume_token)

    state = runtime_state(room_id)
    assert connection_count(state, seat_id) == 2

    stop_supervised!(first_id)
    _ = :sys.get_state(room_pid(room_id))

    state = runtime_state(room_id)
    assert Members.online?(state.members, seat_id)
    assert connection_count(state, seat_id) == 1
    refute Map.has_key?(state.disconnect_timers, seat_id)
  end

  test "closing the final connection starts grace and reconnect rejects stale expiry", %{
    room_id: room_id
  } do
    {:ok, resume_token, %{viewer_id: seat_id}} = Rooms.join(room_id, "Alice")
    {connection_id, _pid, _snapshot} = start_connection(room_id, resume_token)

    stop_supervised!(connection_id)
    _ = :sys.get_state(room_pid(room_id))

    state = runtime_state(room_id)
    refute Members.online?(state.members, seat_id)
    stale_grace_ref = Map.fetch!(state.disconnect_timers, seat_id)

    {_replacement_id, _pid, snapshot} = start_connection(room_id, resume_token)
    assert Map.fetch!(snapshot.players, seat_id).connected

    send(room_pid(room_id), {:remove_player, seat_id, stale_grace_ref})
    _ = :sys.get_state(room_pid(room_id))

    state = runtime_state(room_id)
    assert Members.online?(state.members, seat_id)
    refute Map.has_key?(state.disconnect_timers, seat_id)
  end

  test "navigation handoffs expire only when not claimed by a replacement", %{room_id: room_id} do
    {:ok, observer_token, _} = join_connected(room_id, "Observer")

    for {name, reconnect?} <- [{"Alice", true}, {"Charlie", false}] do
      {:ok, token, %{viewer_id: seat_id}} = join_connected(room_id, name)
      pid = Process.get({:player, token})
      ref = runtime_state(room_id).connections[pid].monitor_ref
      :ok = as_player(token, fn -> Rooms.prepare_handoff(room_id) end)
      stop_supervised!(Process.get({:player_child, token}))
      _ = :sys.get_state(room_pid(room_id))

      {:ok, snapshot} = snapshot_as(room_id, observer_token)
      assert snapshot.players[seat_id].connected

      if reconnect?, do: start_connection(room_id, token)
      send(room_pid(room_id), {:handoff_timeout, pid, ref})
      _ = :sys.get_state(room_pid(room_id))

      {:ok, snapshot} = snapshot_as(room_id, observer_token)
      assert snapshot.players[seat_id].connected == reconnect?
      assert connection_count(runtime_state(room_id), seat_id) == if(reconnect?, do: 1, else: 0)
    end
  end

  test "stale DOWN does not remove a current connection", %{room_id: room_id} do
    {:ok, resume_token, %{viewer_id: seat_id}} = Rooms.join(room_id, "Alice")
    {_connection_id, connection_pid, _snapshot} = start_connection(room_id, resume_token)
    stale_ref = make_ref()

    send(room_pid(room_id), {:DOWN, stale_ref, :process, connection_pid, :normal})
    _ = :sys.get_state(room_pid(room_id))

    state = runtime_state(room_id)
    assert Members.online?(state.members, seat_id)
    assert connection_count(state, seat_id) == 1
  end

  test "leave during a game permanently removes the player", %{
    room_id: room_id
  } do
    {p1, p2, _word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1

    :ok = leave_as(room_id, resume_token_for(state, guesser))

    state = runtime_state(room_id)
    refute match?({:ok, _seat}, Members.fetch(state.members, guesser))
    refute guesser in Members.ordered_ids(state.members)
    refute Map.has_key?(state.disconnect_timers, guesser)
  end

  test "incorrect guess is added to the safe feed", %{room_id: room_id} do
    {p1, p2, _word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1

    assert :incorrect =
             guess_as(room_id, resume_token_for(state, guesser), "wrong-answer")

    {:ok, snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    assert %{kind: :guess, text: text} = List.last(snapshot.feed)
    assert text =~ "wrong-answer"
  end

  test "close guess sends private feedback instead of public chat", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1
    other_player = if guesser == p1, do: p2, else: p1
    replacement = if String.downcase(String.last(word)) == "z", do: "q", else: "z"
    close_guess = String.replace_suffix(word, String.last(word), replacement)

    assert :close =
             guess_as(room_id, resume_token_for(state, guesser), close_guess)

    {:ok, guesser_snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    {:ok, other_snapshot} = snapshot_as(room_id, resume_token_for(state, other_player))

    assert %{kind: :close, text: text} = List.last(guesser_snapshot.feed)
    assert text == "#{close_guess} was close!"
    refute Enum.any?(other_snapshot.feed, &(&1.kind == :close))
  end

  test "close guess ignores case spacing and punctuation for same-length typos", %{
    room_id: room_id
  } do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1

    replacement = if String.downcase(String.last(word)) == "z", do: "q", else: "z"

    close_guess =
      word
      |> String.replace_suffix(String.last(word), replacement)
      |> String.upcase()
      |> String.graphemes()
      |> Enum.join(" ")
      |> Kernel.<>("!")

    assert :close =
             guess_as(room_id, resume_token_for(state, guesser), close_guess)

    {:ok, snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    assert List.last(snapshot.feed).kind == :close
  end

  test "wrong-length guesses are normal incorrect guesses", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1
    wrong_length_guess = word <> "zz"

    assert :incorrect =
             guess_as(
               room_id,
               resume_token_for(state, guesser),
               wrong_length_guess
             )

    {:ok, snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    assert List.last(snapshot.feed).kind == :guess
  end

  test "one-character insertion is a close guess", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1
    close_guess = word <> "z"

    assert :close =
             guess_as(room_id, resume_token_for(state, guesser), close_guess)

    {:ok, snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    assert List.last(snapshot.feed).kind == :close
  end

  test "one-character deletion is a close guess", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1
    close_guess = String.slice(word, 0, String.length(word) - 1)

    assert :close =
             guess_as(room_id, resume_token_for(state, guesser), close_guess)

    {:ok, snapshot} = snapshot_as(room_id, resume_token_for(state, guesser))
    assert List.last(snapshot.feed).kind == :close
  end

  test "drawer cannot guess", %{room_id: room_id} do
    {_p1, _p2, word, state} = start_playing(room_id)

    assert {:error, :drawer_cannot_guess} =
             guess_as(room_id, resume_token_for(state, state.drawer_id), word)
  end

  test "unregistered caller cannot guess", %{room_id: room_id} do
    {_p1, _p2, word, _state} = start_playing(room_id)
    assert {:error, :not_found} = Rooms.guess(room_id, word)
  end

  test "all guessed triggers turn_reveal", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    guesser = if p1 == state.drawer_id, do: p2, else: p1

    assert :correct = guess_as(room_id, resume_token_for(state, guesser), word)

    {:ok, state} = room_snapshot(room_id)
    assert state.phase == :turn_reveal
    assert state.word == word
  end

  test "disconnect and reconnect preserve Scribble score", %{room_id: room_id} do
    {p1, p2, word, state} = start_playing(room_id)
    drawer = state.drawer_id
    guesser = if p1 == drawer, do: p2, else: p1
    drawer_token = resume_token_for(state, drawer)
    guesser_token = resume_token_for(state, guesser)

    assert :correct = guess_as(room_id, guesser_token, word)
    {:ok, scored_snapshot} = snapshot_as(room_id, drawer_token)
    score = Map.fetch!(scored_snapshot.players, guesser).score
    assert score > 0

    stop_supervised!(Process.get({:player_child, guesser_token}))
    _ = :sys.get_state(room_pid(room_id))

    {:ok, offline_snapshot} = snapshot_as(room_id, drawer_token)
    refute Map.fetch!(offline_snapshot.players, guesser).connected
    assert Map.fetch!(offline_snapshot.players, guesser).score == score

    {_connection_id, _pid, reconnected_snapshot} = start_connection(room_id, guesser_token)
    assert Map.fetch!(reconnected_snapshot.players, guesser).connected
    assert Map.fetch!(reconnected_snapshot.players, guesser).score == score
  end

  test "host succession does not change Scribble score", %{room_id: room_id} do
    {host, successor, word, state} = start_playing(room_id)
    assert state.drawer_id == host
    successor_token = resume_token_for(state, successor)

    assert :correct = guess_as(room_id, successor_token, word)
    {:ok, scored_snapshot} = snapshot_as(room_id, successor_token)
    score = Map.fetch!(scored_snapshot.players, successor).score
    assert score > 0

    :ok = leave_as(room_id, resume_token_for(state, host))

    {:ok, successor_snapshot} = snapshot_as(room_id, successor_token)
    assert successor_snapshot.host_id == successor
    assert Map.fetch!(successor_snapshot.players, successor).score == score
  end

  test "an oversized lobby can retry Arena after a player leaves", %{room_id: room_id} do
    tokens =
      for n <- 1..9 do
        {:ok, token, _} = join_connected(room_id, "Player #{n}")
        token
      end

    assert {:error, {:arena_capacity, 8}} =
             start_game_as(room_id, hd(tokens), %{game_mode: :arena, map: "twilight_tower"})

    :ok = leave_as(room_id, List.last(tokens))
    assert :ok = start_game_as(room_id, hd(tokens), %{game_mode: :arena, map: "twilight_tower"})
    assert {:error, :arena_full} = Rooms.join(room_id, "Late")
  end

  test "an arena channel's input moves its player in the frames that follow", %{
    room_id: room_id
  } do
    {:ok, token, _} = join_connected(room_id, "Sam", %{"head" => 9})
    :ok = start_game_as(room_id, token, %{game_mode: :arena, map: "twilight_tower"})

    {:ok, %{map: "twilight_tower"}} = Rooms.open_channel(room_id, token)
    assert_receive {:frame, %{phase: :loading, countdown: nil}}, 1_000
    Rooms.input(room_id, :ready)

    assert_receive {:frame,
                    %{phase: :countdown, countdown: 3, players: [%{x: start, animal: "axolotl"}]}},
                   1_000

    assert_receive {:frame, %{phase: :playing, players: [%{x: ^start}]}}, 4_000

    for seq <- 1..3,
        do:
          Rooms.input(room_id, %{
            seq: seq,
            move: {-1, 0},
            aim: 0,
            fire: false,
            reload: false,
            view_tick: 0
          })

    assert_receive {:frame, %{players: [%{x: x, seq: 3}]}}, 1_000
    assert start - 24 == x
  end
end
