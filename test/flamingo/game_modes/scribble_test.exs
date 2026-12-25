defmodule Flamingo.GameModes.ScribbleTest do
  use ExUnit.Case, async: true

  import Flamingo.TestAssertions, only: [assert_fields: 2]
  require Phoenix.LiveViewTest

  alias Flamingo.GameModes.Scribble

  @now ~U[2026-01-01 00:00:00Z]

  defp roster(connected \\ true) do
    %{
      players: %{
        "a" => %{id: "a", name: "Alice", connected: connected},
        "b" => %{id: "b", name: "Bob", connected: connected}
      },
      player_order: ["a", "b"],
      host_id: "a"
    }
  end

  defp context(options \\ []) do
    %{
      roster: Keyword.get(options, :roster, roster()),
      actor_id: Keyword.get(options, :actor_id, "a"),
      now: @now,
      word_choices: fn _count, used, _options ->
        Enum.reject(["cat", "dog", "bird"], &MapSet.member?(used, &1))
      end,
      select_candidate: Keyword.get(options, :select_candidate, &List.first/1)
    }
  end

  defp admitted do
    state = Scribble.new()
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "a", name: "Alice"}, context())
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "b", name: "Bob"}, context())
    state
  end

  defp complete_turn(state, game_context, drawing_events \\ []) do
    word = List.first(state.word_choices)
    drawer = state.drawer_id
    guesser = if drawer == "a", do: "b", else: "a"
    {:ok, %{state: state}} = Scribble.command(state, drawer, {:select_word, word}, game_context)

    state =
      Enum.reduce(drawing_events, state, fn event, state ->
        {:ok, %{state: state}} = Scribble.command(state, drawer, {:draw, event}, game_context)
        state
      end)

    {:ok, %{state: state}} = Scribble.command(state, guesser, {:guess, word}, game_context)
    {:ok, result} = Scribble.timeout(state, :turn_reveal, game_context)
    {result, word}
  end

  test "start, drawing, guessing, and viewer projection are pure" do
    {:ok, %{state: state, timers: timers}} =
      Scribble.start(admitted(), %{round_count: 1}, context())

    assert state.phase == :word_choice
    assert {:schedule_phase_timeout, :word_choice, 10_000} in timers

    {:ok, %{state: state}} = Scribble.command(state, "a", {:select_word, "cat"}, context())

    {:ok, %{state: state, drawing_delta: event}} =
      Scribble.command(state, "a", {:draw, %{"event_type" => "start"}}, context())

    assert event == %{"event_type" => "start"}
    assert Scribble.view(state, "b", roster()).word == "___"

    {:ok, %{state: state, reply: :correct}} =
      Scribble.command(state, "b", {:guess, "CAT"}, context())

    assert state.phase == :turn_reveal
    assert Scribble.view(state, "b", roster()).word == "cat"
    assert state.scores["b"] > 0
  end

  test "only active guessers can vote" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "c", name: "Cara"}, context())

    for phase <- [:playing, :turn_reveal], actor <- ["a", "c", "unknown"] do
      assert {:error, _} =
               Scribble.command(%{state | phase: phase}, actor, {:vote_drawing, :up}, context())
    end
  end

  test "invalid drawing votes are rejected" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}

    assert {:error, :invalid_command} =
             Scribble.command(state, "b", {:vote_drawing, :invalid}, context())
  end

  test "voting is only available during drawing and turn reveal" do
    state = %{admitted() | drawer_id: "a", word: "cat"}

    for phase <- [:lobby, :word_choice, :game_ended] do
      assert {:error, :not_playing} =
               Scribble.command(%{state | phase: phase}, "b", {:vote_drawing, :up}, context())
    end
  end

  test "a correct guesser can still vote" do
    state = %{
      admitted()
      | phase: :playing,
        drawer_id: "a",
        word: "cat",
        correct_guesses: %{"b" => @now}
    }

    {:ok, %{state: state}} = Scribble.command(state, "b", {:vote_drawing, :up}, context())
    assert state.drawing_votes == %{"b" => :up}
  end

  test "repeated votes count once and switching replaces the vote" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}
    {:ok, %{state: state}} = Scribble.command(state, "b", {:vote_drawing, :up}, context())
    {:ok, %{state: state}} = Scribble.command(state, "b", {:vote_drawing, :up}, context())
    assert state.drawing_votes == %{"b" => :up}
    {:ok, %{state: state}} = Scribble.command(state, "b", {:vote_drawing, :down}, context())
    assert state.drawing_votes == %{"b" => :down}
  end

  test "votes accumulate for the artist across rounds" do
    game_context = %{context() | word_choices: fn _, _, _ -> ["cat"] end}
    {:ok, %{state: state}} = Scribble.start(admitted(), %{round_count: 2}, game_context)

    finished =
      Enum.reduce([:up, :down, :up, nil], state, fn vote, state ->
        drawer = state.drawer_id
        guesser = if drawer == "a", do: "b", else: "a"

        {:ok, %{state: state}} =
          Scribble.command(state, drawer, {:select_word, "cat"}, game_context)

        state =
          if vote do
            {:ok, %{state: voted}} =
              Scribble.command(state, guesser, {:vote_drawing, vote}, game_context)

            voted
          else
            state
          end

        {:ok, %{state: state}} = Scribble.timeout(state, :playing, game_context)
        reveal_vote = if drawer == "a", do: :down, else: vote || :up

        {:ok, %{state: state}} =
          Scribble.command(state, guesser, {:vote_drawing, reveal_vote}, game_context)

        {:ok, %{state: state}} =
          Scribble.command(state, guesser, {:vote_drawing, reveal_vote}, game_context)

        {:ok, %{state: state}} = Scribble.timeout(state, :turn_reveal, game_context)
        state
      end)

    assert %{thumbs_up: 0, thumbs_down: 2} = finished.final_result.players["a"]
    assert %{thumbs_up: 1, thumbs_down: 1} = finished.final_result.players["b"]
  end

  test "starting a new game clears previous voting results" do
    state = %{
      admitted()
      | drawing_votes: %{"b" => :up},
        final_drawings: [%{thumbs_up: 1}],
        final_result: %{}
    }

    {:ok, %{state: restarted}} = Scribble.start(state, %{round_count: 1}, context())
    assert_fields(restarted, %{drawing_votes: %{}, final_drawings: [], final_result: nil})
  end

  test "partial restart keeps scores and feed while resetting match fields" do
    {:ok, %{state: state}} =
      Scribble.start(admitted(), %{round_count: 2, turn_length: 45}, context())

    state = %{state | scores: %{"a" => 10, "b" => 20}}
    feed = state.feed
    {:ok, %{state: restarted}} = Scribble.start(state, %{round_count: 1}, context())
    assert restarted.turn_length == 45
    assert restarted.scores == %{"a" => 10, "b" => 20}
    assert Enum.take(restarted.feed.events, length(feed.events)) == feed.events
    assert restarted.used_words == MapSet.new()
  end

  test "constraint roulette rotates through every constraint for each drawer" do
    pick_last = fn candidates -> List.last(candidates) end
    game_context = context(select_candidate: pick_last)

    {:ok, %{state: roulette}} =
      Scribble.start(
        admitted(),
        %{round_count: 2, game_variant: :constraint_roulette},
        game_context
      )

    assert roulette.constraint == :mirror
    assert Scribble.view(roulette, "b", roster()).constraint == :mirror
    assert Scribble.view(roulette, "b", roster()).game_variant == :constraint_roulette

    {%{state: roulette}, _word} = complete_turn(roulette, game_context)
    assert roulette.drawer_id == "b"
    assert roulette.constraint == :mirror
    assert [%{constraint: :mirror}] = roulette.final_drawings

    {%{state: roulette}, _word} = complete_turn(roulette, game_context)
    assert roulette.drawer_id == "a"
    assert roulette.constraint == :rotating_canvas

    {:ok, %{state: classic}} = Scribble.start(admitted(), %{round_count: 1}, context())
    assert classic.constraint == nil
  end

  test "new roulette modifiers preserve events while enforcing brush size and ink timestamps" do
    for constraint <- [:big_brush, :rainbow_strokes, :fading_ink] do
      game_context =
        context(
          select_candidate: fn candidates ->
            if constraint in candidates, do: constraint, else: List.first(candidates)
          end
        )

      {:ok, %{state: state}} =
        Scribble.start(admitted(), %{game_variant: :constraint_roulette}, game_context)

      assert state.constraint == constraint
      {:ok, %{state: state}} = Scribble.command(state, "a", {:select_word, "cat"}, game_context)

      event = %{
        "event_type" => "start",
        "x" => 30,
        "y" => 70,
        "color" => "#2563eb",
        "line_width" => 3,
        "drawn_at" => 0
      }

      fill = %{"event_type" => "fill", "x" => 10, "y" => 10, "color" => "#dc2626"}

      if constraint == :rainbow_strokes do
        assert {:ok, %{drawing_delta: %{"event_type" => "fill"}}} =
                 Scribble.command(state, "a", {:draw, fill}, context())
      else
        assert :ignored == Scribble.command(state, "a", {:draw, fill}, context())
      end

      assert {:ok, %{state: updated, drawing_delta: delta}} =
               Scribble.command(state, "a", {:draw, event}, context())

      assert updated.current_drawing == [delta]
      assert delta["color"] == "#2563eb"
      assert delta["line_width"] == if(constraint == :big_brush, do: 45, else: 3)
      assert delta["drawn_at"] == if(constraint == :fading_ink, do: 1_767_225_600_000, else: 0)
    end
  end

  test "single-stroke and straight-line constraints are enforced by the game" do
    drawing_state = %{
      admitted()
      | phase: :playing,
        drawer_id: "a",
        word: "cat",
        constraint: :single_stroke
    }

    start_event = %{"event_type" => "start", "x" => 1, "y" => 1}
    end_event = %{"event_type" => "end", "end_x" => 2, "end_y" => 2}

    {:ok, %{state: drawing_state}} =
      Scribble.command(drawing_state, "a", {:draw, start_event}, context())

    {:ok, %{state: drawing_state}} =
      Scribble.command(drawing_state, "a", {:draw, end_event}, context())

    assert :ignored == Scribble.command(drawing_state, "a", {:draw, start_event}, context())

    assert :ignored ==
             Scribble.command(drawing_state, "a", {:draw, %{"event_type" => "clear"}}, context())

    straight_state = %{drawing_state | constraint: :straight_lines, current_drawing: []}

    assert :ignored ==
             Scribble.command(
               straight_state,
               "a",
               {:draw, %{"event_type" => "draw"}},
               context()
             )

    assert {:ok, _result} =
             Scribble.command(straight_state, "a", {:draw, start_event}, context())

    assert :ignored == Scribble.command(straight_state, "a", {:draw, end_event}, context())
  end

  test "lobby and game-ended admits are active and final results remain immutable on removal" do
    state = admitted()
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "c", name: "Cara"}, context())
    assert state.participants["c"] == :active

    final = %{players: %{}, player_order: [], drawings: []}
    state = %{state | phase: :game_ended, final_result: final}
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "c", name: "Cara"}, context())
    assert state.participants["c"] == :active

    post = %{roster() | players: Map.delete(roster().players, "b"), player_order: ["a"]}

    {:ok, %{state: state}} =
      Scribble.remove_member(state, "b", %{name: "Bob"}, context(roster: post))

    assert state.final_result == final
    refute Map.has_key?(state.participants, "b")
  end

  test "in-progress admits spectate only until the next turn" do
    three_player_roster = %{
      roster()
      | players: Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true}),
        player_order: ["a", "b", "c"]
    }

    for phase <- [:word_choice, :playing, :turn_reveal] do
      state = %{admitted() | phase: phase, drawer_id: "a", word: "cat"}

      {:ok, %{state: state}} =
        Scribble.admit_member(
          state,
          %{id: "c", name: "Cara"},
          context(roster: three_player_roster)
        )

      assert state.participants["c"] == :spectator
      assert state.scores["c"] == 0
      assert Scribble.view(state, "c", three_player_roster).participation == :spectator
    end

    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}

    {:ok, %{state: state}} =
      Scribble.admit_member(state, %{id: "c", name: "Cara"}, context(roster: three_player_roster))

    spectator_context = context(roster: three_player_roster)

    assert {:error, :spectator} =
             Scribble.command(state, "c", {:guess, "cat"}, spectator_context)

    assert :ignored =
             Scribble.command(state, "c", {:draw, %{"event_type" => "clear"}}, spectator_context)

    {:ok, %{state: reveal}} =
      Scribble.command(state, "b", {:guess, "cat"}, spectator_context)

    assert reveal.phase == :turn_reveal
    refute Map.has_key?(reveal.score_gains, "c")

    {:ok, %{state: next}} =
      Scribble.timeout(reveal, :turn_reveal, context(roster: three_player_roster))

    assert next.participants["c"] == :active
    assert next.drawer_id == "b"
    assert next.phase == :word_choice
  end

  test "a spectator admitted on the final existing turn extends the current round" do
    three_player_roster = %{
      roster()
      | players: Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true}),
        player_order: ["a", "b", "c"]
    }

    state = %{
      admitted()
      | phase: :turn_reveal,
        drawer_id: "b",
        current_round: 0,
        round_count: 1,
        drawn_this_round: MapSet.new(["a", "b"])
    }

    {:ok, %{state: state}} =
      Scribble.admit_member(state, %{id: "c", name: "Cara"}, context(roster: three_player_roster))

    {:ok, %{state: next, status: :continue}} =
      Scribble.timeout(state, :turn_reveal, context(roster: three_player_roster))

    assert next.phase == :word_choice
    assert next.drawer_id == "c"
    assert next.participants["c"] == :active
    assert next.current_round == 0
  end

  test "spectators do not affect the drawer scoring denominator" do
    four_player_roster = %{
      players: %{
        "a" => %{id: "a", name: "Alice", connected: true},
        "b" => %{id: "b", name: "Bob", connected: true},
        "c" => %{id: "c", name: "Cara", connected: true},
        "d" => %{id: "d", name: "Drew", connected: true}
      },
      player_order: ["a", "b", "c", "d"],
      host_id: "a"
    }

    {:ok, %{state: state}} =
      Scribble.admit_member(admitted(), %{id: "c", name: "Cara"}, context())

    state = %{state | phase: :playing, drawer_id: "a", word: "cat"}

    {:ok, %{state: state}} =
      Scribble.admit_member(
        state,
        %{id: "d", name: "Drew"},
        context(roster: four_player_roster)
      )

    game_context = context(roster: four_player_roster)
    {:ok, %{state: state}} = Scribble.command(state, "b", {:guess, "cat"}, game_context)
    {:ok, %{state: reveal}} = Scribble.command(state, "c", {:guess, "cat"}, game_context)

    assert reveal.phase == :turn_reveal
    assert reveal.score_gains["a"] == 350
    refute Map.has_key?(reveal.score_gains, "d")
  end

  test "reconnect preserves spectator status and start promotes all participants" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}
    {:ok, %{state: state}} = Scribble.admit_member(state, %{id: "c", name: "Cara"}, context())

    {:ok, %{state: reconnected}} = Scribble.connection_changed(state, "c", :online, context())
    assert reconnected.participants["c"] == :spectator

    rematch_roster = %{
      roster()
      | players: Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true}),
        player_order: ["a", "b", "c"]
    }

    {:ok, %{state: restarted}} = Scribble.start(reconnected, %{}, context(roster: rematch_roster))
    assert Enum.all?(restarted.participants, fn {_id, status} -> status == :active end)
  end

  test "deterministic hints reveal candidates and schedule the next hint" do
    {:ok, %{state: state}} = Scribble.start(admitted(), %{}, context())
    {:ok, %{state: state}} = Scribble.command(state, "a", {:select_word, "bird"}, context())
    {:ok, %{state: hinted, timers: timers}} = Scribble.timeout(state, :reveal_hint, context())
    assert hinted.revealed_indices == [0]
    assert match?([{:schedule_hint_timeout, :reveal_hint, _}], timers)
  end

  test "hint schedule spreads reveals across the turn for every round length" do
    for turn_length <- [15, 30, 45, 120] do
      schedule = Scribble.hint_schedule("flamingo", turn_length)
      turn_ms = turn_length * 1000

      # 8 letters -> up to half revealed
      assert length(schedule) == 4
      assert schedule == Enum.sort(schedule)
      assert Enum.all?(schedule, &(&1 >= trunc(turn_ms * 0.3)))
      assert Enum.all?(schedule, &(&1 < turn_ms))
    end
  end

  test "hint schedule reveals at most half the letters" do
    assert length(Scribble.hint_schedule("cat", 45)) == 1
    assert length(Scribble.hint_schedule("Pac-Man", 45)) == 3
    assert Scribble.hint_schedule("a", 45) == []
  end

  test "online is an unchanged continuing transition while offline reconciles completion" do
    three_player_roster = %{
      roster()
      | players: Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true}),
        player_order: ["a", "b", "c"]
    }

    {:ok, %{state: state}} =
      Scribble.admit_member(
        admitted(),
        %{id: "c", name: "Cara"},
        context(roster: three_player_roster)
      )

    state = %{
      state
      | phase: :playing,
        drawer_id: "a",
        word: "cat",
        correct_guesses: %{"b" => @now}
    }

    {:ok, %{state: online, status: :continue, timers: []}} =
      Scribble.connection_changed(state, "c", :online, context(roster: three_player_roster))

    assert online == state

    offline_roster =
      put_in(three_player_roster, [:players, "c", :connected], false)

    {:ok, %{state: offline, status: :continue, timers: timers}} =
      Scribble.connection_changed(state, "c", :offline, context(roster: offline_roster))

    assert offline.phase == :turn_reveal
    assert {:schedule_phase_timeout, :turn_reveal, 5_000} in timers
  end

  test "removing guessers reconciles completion without ending an active turn early" do
    three_player_roster = %{
      players: %{
        "a" => %{id: "a", name: "Alice", connected: true},
        "b" => %{id: "b", name: "Bob", connected: true},
        "c" => %{id: "c", name: "Cara", connected: true}
      },
      player_order: ["a", "b", "c"],
      host_id: "a"
    }

    {:ok, %{state: state}} =
      Scribble.admit_member(admitted(), %{id: "c", name: "Cara"}, context())

    playing = %{
      state
      | phase: :playing,
        drawer_id: "a",
        word: "cat",
        correct_guesses: %{"b" => @now}
    }

    without_c = %{
      three_player_roster
      | players: Map.delete(three_player_roster.players, "c"),
        player_order: ["a", "b"]
    }

    {:ok, %{state: completed}} =
      Scribble.remove_member(playing, "c", %{name: "Cara"}, context(roster: without_c))

    assert completed.phase == :turn_reveal

    without_b = %{
      three_player_roster
      | players: Map.delete(three_player_roster.players, "b"),
        player_order: ["a", "c"]
    }

    {:ok, %{state: continuing}} =
      Scribble.remove_member(playing, "b", %{name: "Bob"}, context(roster: without_b))

    assert continuing.phase == :playing
  end

  defp three_playing do
    players = Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true})
    three = %{roster() | players: players, player_order: ["a", "b", "c"]}
    {:ok, %{state: state}} = Scribble.admit_member(admitted(), players["c"], context())
    {:ok, %{state: state}} = Scribble.start(state, %{round_count: 1}, context(roster: three))
    {:ok, %{state: state}} = Scribble.command(state, "a", {:select_word, "cat"}, context())
    {:ok, %{state: state}} = Scribble.command(state, "b", {:guess, "cat"}, context(roster: three))
    {state, three}
  end

  defp leave(state, id, roster) do
    {removed, players} = Map.pop!(roster.players, id)
    roster = %{roster | players: players, player_order: List.delete(roster.player_order, id)}
    {:ok, result} = Scribble.remove_member(state, id, removed, context(roster: roster))
    {result, roster}
  end

  test "a disconnected player is not the first drawer" do
    three = %{
      players:
        Map.new([{"a", false}, {"b", true}, {"c", true}], fn {id, connected} ->
          {id, %{id: id, name: id, connected: connected}}
        end),
      player_order: ["a", "b", "c"],
      host_id: "b"
    }

    {:ok, %{state: state}} = Scribble.admit_member(admitted(), three.players["c"], context())

    {:ok, %{state: state}} =
      Scribble.start(state, %{}, context(roster: three, actor_id: "b"))

    assert state.drawer_id == "b"
  end

  test "a turn whose drawer leaves scores nobody" do
    {state, three} = three_playing()
    {%{state: state}, _} = leave(state, "a", three)

    assert state.phase == :turn_reveal
    assert state.scores == %{"b" => 0, "c" => 0}
    assert state.score_gains == %{}
  end

  test "a guesser who leaves keeps their guess and their place in the results, unranked in history" do
    {state, three} = three_playing()
    {%{state: state}, two} = leave(state, "b", three)
    {:ok, %{state: state}} = Scribble.command(state, "c", {:guess, "cat"}, context(roster: two))

    assert state.phase == :turn_reveal
    assert state.scores["a"] == 350

    {%{state: state}, one} = leave(state, "c", two)

    {:ok, %{status: {:finished, result}}} =
      Scribble.timeout(state, :turn_reveal, context(roster: one))

    assert %{name: "Bob", score: 400} = result.players["b"]
    assert result.player_order == ["a", "b", "c"]

    assert [%{placement: 1, seat_id: "a"}, %{placement: nil, score: 400}, %{placement: nil}] =
             Scribble.history(result).players
  end

  test "a game ends once one player is left" do
    {state, three} = three_playing()
    {%{state: state, status: :continue}, two} = leave(state, "c", three)
    {%{status: {:finished, result}}, _} = leave(%{state | phase: :playing}, "b", two)

    refute Scribble.history(result).completed?
  end

  test "a removed next drawer is skipped after reveal" do
    three_player_roster = %{
      players: %{
        "a" => %{id: "a", name: "Alice", connected: true},
        "b" => %{id: "b", name: "Bob", connected: true},
        "c" => %{id: "c", name: "Cara", connected: true}
      },
      player_order: ["a", "b", "c"],
      host_id: "a"
    }

    {:ok, %{state: state}} =
      Scribble.admit_member(admitted(), %{id: "c", name: "Cara"}, context())

    reveal = %{
      state
      | phase: :turn_reveal,
        drawer_id: "a",
        drawn_this_round: MapSet.new(["a"])
    }

    without_b = %{
      three_player_roster
      | players: Map.delete(three_player_roster.players, "b"),
        player_order: ["a", "c"]
    }

    {:ok, %{state: state}} =
      Scribble.remove_member(reveal, "b", %{name: "Bob"}, context(roster: without_b))

    {:ok, %{state: next}} = Scribble.timeout(state, :turn_reveal, context(roster: without_b))
    assert next.phase == :word_choice
    assert next.drawer_id == "c"
  end

  test "drawing undo removes the latest operation and empty undo is ignored" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}
    start = %{"event_type" => "start"}
    point = %{"event_type" => "point"}

    {:ok, %{state: state}} = Scribble.command(state, "a", {:draw, start}, context())
    {:ok, %{state: state}} = Scribble.command(state, "a", {:draw, point}, context())

    {:ok, %{state: undone, drawing_delta: %{"event_type" => "undo"}}} =
      Scribble.command(state, "a", {:draw, %{"event_type" => "undo"}}, context())

    assert undone.current_drawing == []
    assert :ignored = Scribble.command(undone, "a", {:draw, %{"event_type" => "undo"}}, context())
    assert :ignored = Scribble.command(state, "b", {:draw, start}, context())
  end

  test "close and incorrect guesses do not leak the word to the guesser" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}

    assert {:ok, %{reply: :close, status: :continue}} =
             Scribble.command(state, "b", {:guess, "bat"}, context())

    {:ok, %{state: state, reply: :incorrect}} =
      Scribble.command(state, "b", {:guess, "horse"}, context())

    guesser = Scribble.view(state, "b", roster())
    drawer = Scribble.view(state, "a", roster())
    assert guesser.word == "___"
    refute guesser.word_visible?
    assert drawer.word == "cat"
    assert drawer.word_visible?
  end

  test "empty and whitespace-only guesses are rejected without touching the feed" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}

    for guess <- ["", " ", "\t\n  "] do
      assert {:error, :invalid_guess} = Scribble.command(state, "b", {:guess, guess}, context())
    end

    {:ok, %{state: guessed, reply: :incorrect}} =
      Scribble.command(state, "b", {:guess, "  horse  "}, context())

    assert [%{event: {:guess, "b", _name, "horse"}}] = guessed.feed.events -- state.feed.events
  end

  test "punctuation stays visible for everyone without revealing letters or numbers" do
    word = "O'Neil’s well-being (é2/猫)! +?"
    masked = "_'____’_ ____-_____ (__/_)! +?"
    state = %{admitted() | phase: :playing, drawer_id: "a", word: word}

    assert Scribble.view(state, "a", roster()).word == word

    for viewer <- ["b", "c", "spectator"] do
      view = Scribble.view(state, viewer, roster())
      assert view.word == masked
      refute view.word_visible?
    end

    hinted = %{state | revealed_indices: [2]}
    view = Scribble.view(hinted, "b", roster())
    assert view.word == "_'N___’_ ____-_____ (__/_)! +?"

    html =
      Phoenix.LiveViewTest.render_component(&FlamingoWeb.GameComponents.game_header/1,
        word: view.word,
        revealed_indices: view.revealed_indices
      )

    chars = html |> LazyHTML.from_fragment() |> LazyHTML.query("#game-word-hint")

    assert LazyHTML.text(chars) |> String.replace(~r/\s/u, "") ==
             "_'N___’_____-_____(__/_)!+?"
  end

  test "hyphens are visible and optional with or without spaces in guesses" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "Jack-in-the-box"}

    assert Scribble.view(state, "b", roster()).word == "____-__-___-___"

    hinted = %{state | revealed_indices: [5]}
    assert Scribble.view(hinted, "b", roster()).word == "____-i_-___-___"

    for guess <- ["Jack-in-the-box", "jackinthebox", "jack in the box", " JACK - in-the box "] do
      assert {:ok, %{reply: :correct}} =
               Scribble.command(state, "b", {:guess, guess}, context())
    end

    for guess <- ["j ackinthebox", "jackinthebox!", "jack--in-the-box"] do
      assert {:ok, %{reply: :incorrect}} =
               Scribble.command(state, "b", {:guess, guess}, context())
    end
  end

  test "punctuation in the word is optional in guesses" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "Doge’s Palace (Mr. X)"}

    for guess <- [
          "doges palace mr x",
          "Doge’s Palace (Mr. X)",
          "doge's palace mr x",
          "doge s palace ( mr . x )"
        ] do
      assert {:ok, %{reply: :correct}} =
               Scribble.command(state, "b", {:guess, guess}, context())
    end

    for guess <- [
          "dogespalace mr x",
          "doges palace mr x)!",
          "doge''s palace mr x",
          "doges palace mr"
        ] do
      assert {:ok, %{reply: reply}} = Scribble.command(state, "b", {:guess, guess}, context())
      refute reply == :correct
    end
  end

  test "accents are optional in guesses" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "Les Misérables"}

    for guess <- ["les miserables", "Les Misérables", "les mise\u0301rables"] do
      assert {:ok, %{reply: :correct}} =
               Scribble.command(state, "b", {:guess, guess}, context())
    end
  end

  test "correct guesses preserve other punctuation and spacing behavior" do
    state = %{admitted() | phase: :playing, drawer_id: "a", word: "cat"}

    for correct_guess <- ["CAT", " cat "] do
      assert {:ok, %{reply: :correct}} =
               Scribble.command(state, "b", {:guess, correct_guess}, context())
    end

    for incorrect_guess <- ["c a t", "cat!"] do
      assert {:ok, %{reply: :incorrect}} =
               Scribble.command(state, "b", {:guess, incorrect_guess}, context())
    end
  end

  test "a complete deterministic game finishes with both turns and final results" do
    {:ok, %{state: state}} = Scribble.start(admitted(), %{round_count: 1}, context())

    {:ok, %{state: state}} =
      Scribble.command(state, "a", {:select_word, "cat"}, context())

    {:ok, %{state: state}} = Scribble.command(state, "b", {:guess, "cat"}, context())
    assert state.phase == :turn_reveal

    {:ok, %{state: state}} = Scribble.timeout(state, :turn_reveal, context())
    assert state.phase == :word_choice
    assert state.drawer_id == "b"

    {:ok, %{state: state}} =
      Scribble.command(state, "b", {:select_word, "dog"}, context())

    {:ok, %{state: state}} = Scribble.command(state, "a", {:guess, "dog"}, context())

    assert {:ok,
            %{
              state: finished,
              status: {:finished, result},
              timers: [:cancel_phase_timeout, :cancel_hint_timeout]
            }} = Scribble.timeout(state, :turn_reveal, context())

    assert finished.phase == :game_ended
    assert result.player_order == ["a", "b"]
    assert length(result.drawings) == 2
    assert result.score_history == [%{"a" => 100, "b" => 400}, %{"a" => 500, "b" => 500}]
  end

  test "a deterministic two-round game resets round state and retains drawing history" do
    words = ["cat", "dog", "bird", "fish"]

    game_context = %{
      context()
      | word_choices: fn _count, used, _options ->
          Enum.reject(words, &MapSet.member?(used, &1))
        end
    }

    {:ok, %{state: state}} = Scribble.start(admitted(), %{round_count: 2}, game_context)

    start_event = %{
      "event_type" => "start",
      "x" => 10,
      "y" => 20,
      "color" => "#000000",
      "line_width" => 9
    }

    draw_event = %{
      "event_type" => "draw",
      "start_x" => 10,
      "start_y" => 20,
      "end_x" => 30,
      "end_y" => 40,
      "color" => "#000000",
      "line_width" => 9
    }

    {%{state: state}, "cat"} = complete_turn(state, game_context, [start_event, draw_event])
    refute "cat" in state.word_choices

    {%{state: state}, "dog"} = complete_turn(state, game_context)
    assert state.phase == :word_choice
    assert state.current_round == 1
    assert state.drawn_this_round == MapSet.new()
    assert state.drawer_id == "a"
    refute "cat" in state.word_choices
    refute "dog" in state.word_choices

    {%{state: state}, "bird"} = complete_turn(state, game_context)

    {%{state: finished, status: {:finished, result}}, "fish"} =
      complete_turn(state, game_context)

    assert finished.phase == :game_ended
    assert length(result.drawings) == 4

    assert [
             %{
               drawer_id: "a",
               word: "cat",
               round_number: 1,
               ops: [["p", "#000000", 9, [10, 20, 20, 20]]]
             }
             | _
           ] = result.drawings
  end

  test "a game nobody is left to finish is marked abandoned for history" do
    {:ok, %{state: state}} = Scribble.start(admitted(), %{round_count: 2}, context())
    {:ok, %{state: state}} = Scribble.command(state, "a", {:select_word, "cat"}, context())
    {:ok, %{state: state}} = Scribble.command(state, "b", {:guess, "cat"}, context())

    offline = context(roster: roster(false))
    assert {:ok, %{status: {:finished, result}}} = Scribble.timeout(state, :turn_reveal, offline)

    refute Scribble.history(result).completed?
  end

  test "a word list shorter than the game refills instead of ending it" do
    words_context = %{
      context()
      | word_choices: fn _count, used, _options ->
          Enum.reject(["cat", "dog"], &MapSet.member?(used, &1))
        end
    }

    {:ok, %{state: state}} = Scribble.start(admitted(), %{round_count: 2}, words_context)
    {%{state: state}, "cat"} = complete_turn(state, words_context)
    {%{state: state}, "dog"} = complete_turn(state, words_context)
    assert state.phase == :word_choice
    {%{state: state}, "cat"} = complete_turn(state, words_context)

    {%{status: {:finished, result}}, "dog"} = complete_turn(state, words_context)
    assert length(result.drawings) == 4
    assert Scribble.history(result).completed?
  end

  test "an empty word list finishes without scheduling another phase" do
    exhausted_context = %{
      context()
      | word_choices: fn _count, _used, _options -> [] end
    }

    assert {:ok,
            %{
              state: %{phase: :game_ended},
              status: {:finished, result},
              timers: [:cancel_phase_timeout, :cancel_hint_timeout]
            }} = Scribble.start(admitted(), %{round_count: 1}, exhausted_context)

    assert result.drawings == []
  end

  describe "last-place Spin" do
    setup do
      roster = %{
        roster()
        | players: Map.put(roster().players, "c", %{id: "c", name: "Cara", connected: true}),
          player_order: ["a", "b", "c"]
      }

      context = %{context(roster: roster) | word_choices: fn _, _, _ -> ["cat"] end}

      {:ok, %{state: state}} =
        Scribble.admit_member(admitted(), %{id: "c", name: "Cara"}, context)

      %{state: state, context: context}
    end

    test "awards only at round boundaries in both variants, replacing unused charges", %{
      state: state,
      context: context
    } do
      for variant <- [:classic, :constraint_roulette] do
        {:ok, %{state: state}} =
          Scribble.start(
            state,
            %{round_count: 3, spin_enabled: true, game_variant: variant},
            context
          )

        assert state.spin_holder == nil

        state = %{
          state
          | phase: :turn_reveal,
            scores: %{"a" => 600, "b" => -100, "c" => 200},
            drawn_this_round: MapSet.new(["a", "b"])
        }

        {:ok, %{state: next}} = Scribble.timeout(state, :turn_reveal, context)
        assert next.drawer_id == "c"
        assert next.spin_holder == nil

        {:ok, %{state: awarded}} =
          Scribble.timeout(
            %{next | phase: :turn_reveal, drawn_this_round: MapSet.new(["a", "b", "c"])},
            :turn_reveal,
            context
          )

        assert awarded.current_round == 1
        assert awarded.spin_holder == "b"

        {:ok, %{state: replaced}} =
          Scribble.timeout(
            %{
              awarded
              | phase: :turn_reveal,
                scores: %{"a" => 800, "b" => 700, "c" => 300},
                drawn_this_round: MapSet.new(["a", "b", "c"])
            },
            :turn_reveal,
            context
          )

        assert replaced.spin_holder == "c"
      end
    end

    test "ties, disabled games, and disconnected players", %{state: state, context: context} do
      boundary = %{
        state
        | phase: :turn_reveal,
          spin_enabled: true,
          drawn_this_round: MapSet.new(["a", "b", "c"]),
          scores: %{"a" => 500, "b" => -100, "c" => -100}
      }

      last = %{context | select_candidate: &List.last/1}
      {:ok, %{state: tied}} = Scribble.timeout(boundary, :turn_reveal, last)
      assert tied.spin_holder == "c"

      for candidate <- [
            %{boundary | scores: %{"a" => 10, "b" => 10, "c" => 10}},
            %{boundary | spin_enabled: false}
          ] do
        {:ok, %{state: next}} = Scribble.timeout(candidate, :turn_reveal, context)
        assert next.spin_holder == nil
      end

      offline = put_in(context, [:roster, :players, "c", :connected], false)
      {:ok, %{state: next}} = Scribble.timeout(boundary, :turn_reveal, offline)
      assert next.spin_holder == nil
    end

    test "activation is authorized, consumed once, and survives reconnect without restarting", %{
      state: state,
      context: context
    } do
      playing = %{
        state
        | phase: :playing,
          spin_enabled: true,
          spin_holder: "b",
          drawer_id: "a",
          word: "cat"
      }

      assert Scribble.view(playing, "b", context.roster).spin_available?

      for {candidate, actor} <- [
            {playing, "a"},
            {playing, "c"},
            {playing, "unknown"},
            {%{playing | phase: :word_choice}, "b"},
            {%{playing | phase: :turn_reveal}, "b"},
            {%{playing | spin_enabled: false}, "b"},
            {%{playing | constraint: :rotating_canvas}, "b"},
            {%{playing | correct_guesses: %{"b" => @now}}, "b"},
            {%{playing | participants: Map.put(playing.participants, "b", :spectator)}, "b"}
          ] do
        assert {:error, :spin_unavailable} =
                 Scribble.command(candidate, actor, :use_spin, context)
      end

      offline = put_in(context, [:roster, :players, "c", :connected], false)
      assert {:error, :spin_unavailable} = Scribble.command(playing, "b", :use_spin, offline)

      {:ok, %{state: used}} =
        Scribble.command(%{playing | constraint: :mirror}, "b", :use_spin, context)

      assert used.constraint == :mirror
      assert used.spin_holder == nil
      assert used.spin_started_at == 1_767_225_600_000
      assert {:error, :spin_unavailable} = Scribble.command(used, "b", :use_spin, context)
      {:ok, %{state: reconnected}} = Scribble.connection_changed(used, "b", :online, context)
      assert reconnected == used

      assert Enum.any?(
               Scribble.view(used, "a", context.roster).feed,
               &(&1.text == "Bob used Spin on Alice")
             )

      {:ok, %{state: reveal}} = Scribble.timeout(used, :playing, context)
      assert reveal.spin_started_at == nil
      {:ok, %{state: restarted}} = Scribble.start(used, %{}, context)
      assert restarted.spin_holder == nil
      assert restarted.spin_started_at == nil
    end
  end
end
