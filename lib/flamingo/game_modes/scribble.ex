defmodule Flamingo.GameModes.Scribble do
  @moduledoc """
  Pure Scribble transitions. Every accepted transition reports whether the
  mode should `:continue` or has `{:finished, result}`.
  """

  alias Flamingo.{DrawingShare, Feed, GameHistory, GameSettings, Scoring}
  alias Flamingo.GameHistory.ScribbleResult

  @constraints [
    :big_brush,
    :rainbow_strokes,
    :fading_ink,
    :kaleidoscope,
    :hidden_canvas,
    :single_stroke,
    :straight_lines,
    :rotating_canvas,
    :mirror,
    :wrapped_present
  ]

  @prizes [
    %{name: "A golden bauble", art: :bauble, points: 300},
    %{name: "Chocolate coins", art: :coins, points: 150},
    %{name: "A box of mince pies", art: :pies, points: 100},
    %{name: "Socks", art: :socks, points: 0},
    %{name: "A Brussels sprout", art: :sprout, points: -50},
    %{name: "A lump of coal", art: :coal, points: -150}
  ]
  @present_wait_ms 15_000
  @present_reveal_ms 6_000

  def new do
    Map.merge(GameSettings.defaults(), %{
      phase: :lobby,
      participants: %{},
      scores: %{},
      round_count: 3,
      game_variant: :classic,
      constraint: nil,
      spin_enabled: false,
      spin_holder: nil,
      spin_started_at: nil,
      remaining_constraints: %{},
      presents: false,
      round_scores: %{},
      present: nil,
      drawer_id: nil,
      current_round: 0,
      drawn_this_round: MapSet.new(),
      word: nil,
      word_choices: [],
      used_words: MapSet.new(),
      current_drawing: [],
      drawing_votes: %{},
      correct_guesses: %{},
      revealed_indices: [],
      pending_hint_delays: [],
      score_gains: %{},
      score_history: [],
      final_drawings: [],
      drawing_id: nil,
      departed_scores: %{},
      final_result: nil,
      feed: Feed.new()
    })
  end

  def admit_member(state, %{id: id} = candidate, _context) do
    participation =
      if state.phase in [:word_choice, :playing, :turn_reveal], do: :spectator, else: :active

    state = %{
      state
      | participants: Map.put(state.participants, id, participation),
        scores: Map.put(state.scores, id, 0)
    }

    {feed, _} = Feed.player_joined(state.feed, id, candidate.name)
    ok(%{state | feed: feed})
  end

  def connection_changed(state, seat_id, :offline, context) do
    transition(state, reconcile_completion(state, seat_id, context), :ok)
  end

  def connection_changed(state, _seat_id, :online, _context), do: ok(state)

  def remove_member(state, seat_id, removed, context) do
    state = %{
      state
      | participants: Map.delete(state.participants, seat_id),
        departed_scores:
          Map.put(state.departed_scores, seat_id, Map.get(state.scores, seat_id, 0)),
        scores: Map.delete(state.scores, seat_id),
        correct_guesses: Map.delete(state.correct_guesses, seat_id),
        score_gains: Map.delete(state.score_gains, seat_id),
        remaining_constraints: Map.delete(state.remaining_constraints, seat_id)
    }

    {feed, _} = Feed.player_left(state.feed, seat_id, removed.name)
    state = %{state | feed: feed}

    next =
      cond do
        state.phase in [:word_choice, :playing] and seat_id == state.drawer_id ->
          if state.phase == :playing,
            do: enter_reveal(state, context),
            else: next_turn(state, context)

        state.phase == :playing ->
          reconcile_completion(state, seat_id, context)

        state.phase == :present and seat_id == state.present.winner ->
          next_round(%{state | present: nil}, context)

        true ->
          {state, []}
      end

    transition(state, next, :ok)
  end

  def start(state, settings, context) do
    round_count = Map.get(settings, :round_count, state.round_count)
    game_variant = Map.get(settings, :game_variant, state.game_variant)
    spin_enabled = Map.get(settings, :spin_enabled, state.spin_enabled)
    presents = Map.get(settings, :presents, state.presents)
    roster = context.roster

    with true <- context.actor_id == roster.host_id || {:error, :not_host},
         true <- online_count(roster) >= 2 || {:error, :not_enough_players},
         true <- round_count in 1..5 || {:error, :invalid_round_count},
         true <- is_boolean(spin_enabled) || {:error, :invalid_spin_enabled},
         true <- is_boolean(presents) || {:error, :invalid_presents},
         {:ok, shared_settings} <- GameSettings.validate(settings, state),
         true <-
           game_variant in [:classic, :constraint_roulette] ||
             {:error, :invalid_game_variant} do
      participants = Map.new(state.participants, fn {id, _} -> {id, :active} end)

      state = Map.merge(state, shared_settings)

      state = %{
        state
        | round_count: round_count,
          game_variant: game_variant,
          spin_enabled: spin_enabled,
          spin_holder: nil,
          spin_started_at: nil,
          constraint: nil,
          remaining_constraints: %{},
          presents: presents,
          round_scores: state.scores,
          present: nil,
          participants: participants,
          drawer_id: Enum.find(roster.player_order, &active?(participants, &1)),
          current_round: 0,
          drawn_this_round: MapSet.new(),
          used_words: MapSet.new(),
          score_history: [],
          final_drawings: [],
          final_result: nil
      }

      transition(state, enter_word_choice(state, context), :ok)
    else
      {:error, _} = error -> error
    end
  end

  def command(state, actor, {:select_word, word}, _context) do
    cond do
      state.phase != :word_choice -> {:error, :not_word_choice}
      actor != state.drawer_id -> {:error, :not_drawer}
      word not in state.word_choices -> {:error, :invalid_word}
      true -> transition(state, enter_playing(state, word), :ok)
    end
  end

  def command(state, actor, {:draw, event}, context) when is_map(event) do
    if state.phase == :playing and actor == state.drawer_id and active?(state, actor) and
         constraint_event_allowed?(state, event) do
      event = constrain_event(state.constraint, event, context.now)

      drawing =
        if event["event_type"] == "undo",
          do: undo(state.current_drawing),
          else: state.current_drawing ++ [event]

      if drawing == state.current_drawing,
        do: :ignored,
        else: ok(%{state | current_drawing: drawing}, :ok, [], nil, event)
    else
      :ignored
    end
  end

  def command(_state, _actor, {:draw, _event}, _context), do: :ignored

  def command(state, actor, :use_spin, context) do
    if spin_available?(state, actor, context.roster) do
      {feed, _} =
        Feed.spin_used(
          state.feed,
          context.roster.players[actor].name,
          context.roster.players[state.drawer_id].name
        )

      ok(%{
        state
        | spin_holder: nil,
          spin_started_at: DateTime.to_unix(context.now, :millisecond),
          feed: feed
      })
    else
      {:error, :spin_unavailable}
    end
  end

  def command(state, actor, :open_present, context) do
    if state.phase == :present and state.present.winner == actor and is_nil(state.present.prize),
      do: transition(state, open_present(state, context), :ok),
      else: {:error, :present_unavailable}
  end

  def command(state, actor, {:vote_drawing, vote}, context) when vote in [:up, :down] do
    cond do
      state.phase not in [:playing, :turn_reveal] ->
        {:error, :not_playing}

      not active?(state, actor) ->
        {:error, :not_guesser}

      actor == state.drawer_id ->
        {:error, :drawer_cannot_vote}

      Map.get(state.drawing_votes, actor) == vote ->
        ok(state)

      true ->
        {feed, _} = Feed.drawing_vote(state.feed, actor, context.roster.players[actor].name, vote)
        votes = Map.put(state.drawing_votes, actor, vote)

        drawings =
          if state.phase == :turn_reveal do
            List.update_at(state.final_drawings, -1, fn drawing ->
              %{
                drawing
                | thumbs_up: Enum.count(votes, fn {_, vote} -> vote == :up end),
                  thumbs_down: Enum.count(votes, fn {_, vote} -> vote == :down end)
              }
            end)
          else
            state.final_drawings
          end

        ok(%{state | drawing_votes: votes, final_drawings: drawings, feed: feed})
    end
  end

  def command(state, actor, {:guess, text}, context) when is_binary(text) do
    text = String.trim(text)

    cond do
      text == "" ->
        {:error, :invalid_guess}

      state.phase != :playing ->
        {:error, :not_playing}

      Map.get(state.participants, actor) == :spectator ->
        {:error, :spectator}

      Map.get(state.participants, actor) != :active ->
        {:error, :not_found}

      actor == state.drawer_id ->
        {:error, :drawer_cannot_guess}

      Map.has_key?(state.correct_guesses, actor) ->
        {:error, :already_guessed}

      correct?(text, state.word) ->
        player = context.roster.players[actor]
        guesses = Map.put(state.correct_guesses, actor, context.now)
        {feed, _} = Feed.correct_guess(state.feed, actor, player.name)
        state = %{state | correct_guesses: guesses, feed: feed}

        transition(
          state,
          if(all_online_guessed?(state, context.roster),
            do: enter_reveal(state, context),
            else: {state, []}
          ),
          :correct
        )

      close?(text, state.word) ->
        {feed, _} = Feed.close_guess(state.feed, actor, text)
        ok(%{state | feed: feed}, :close)

      true ->
        player = context.roster.players[actor]
        {feed, _} = Feed.guess(state.feed, actor, player.name, text)
        ok(%{state | feed: feed}, :incorrect)
    end
  end

  def command(_state, _actor, {:guess, _}, _context), do: {:error, :invalid_guess}
  def command(_state, _actor, _command, _context), do: {:error, :invalid_command}

  def timeout(state, :word_choice, context) when state.phase == :word_choice do
    case choose(context, state.word_choices) do
      nil -> :ignored
      word -> transition(state, enter_playing(state, word), :ok)
    end
  end

  def timeout(state, :playing, context) when state.phase == :playing,
    do: transition(state, enter_reveal(state, context), :ok)

  def timeout(state, :turn_reveal, context) when state.phase == :turn_reveal,
    do: transition(state, next_turn(state, context), :ok)

  def timeout(%{phase: :present, present: %{prize: nil}} = state, :present, context),
    do: transition(state, open_present(state, context), :ok)

  def timeout(%{phase: :present} = state, :present, context),
    do: transition(state, next_round(%{state | present: nil}, context), :ok)

  def timeout(state, :reveal_hint, context) when state.phase == :playing do
    available = Enum.reject(letter_positions(state.word), &(&1 in state.revealed_indices))

    if available == [] or
         length(state.revealed_indices) >= div(length(letter_positions(state.word)), 2),
       do: ok(%{state | pending_hint_delays: []}, :ok, [:cancel_hint_timeout]),
       else:
         schedule_hint(%{
           state
           | revealed_indices: [choose(context, available) | state.revealed_indices]
         })
  end

  def timeout(_state, _key, _context), do: :ignored

  def view(state, viewer, roster) do
    visible =
      viewer == state.drawer_id or Map.has_key?(state.correct_guesses, viewer) or
        state.phase in [:turn_reveal, :present, :game_ended]

    result = if state.phase == :game_ended, do: state.final_result

    %{
      mode: :scribble,
      phase: state.phase,
      viewer_id: viewer,
      participation: Map.get(state.participants, viewer),
      players:
        Map.new(roster.players, fn {id, p} ->
          {id, Map.put(p, :score, Map.fetch!(state.scores, id))}
        end),
      player_order: roster.player_order,
      host_id: roster.host_id,
      drawer_id: state.drawer_id,
      round_count: state.round_count,
      turn_length: state.turn_length,
      current_round: state.current_round,
      custom_words: if(viewer == roster.host_id, do: state.custom_words, else: []),
      include_default_words:
        if(viewer == roster.host_id, do: state.include_default_words, else: false),
      word_list: state.word_list,
      game_variant: state.game_variant,
      teams: %{},
      can_guess?: active?(state, viewer) and viewer != state.drawer_id,
      constraint: state.constraint,
      spin_enabled: state.spin_enabled,
      spin_holder: state.spin_holder,
      spin_available?: spin_available?(state, viewer, roster),
      spin_started_at: state.spin_started_at,
      present:
        state.present &&
          %{
            name: roster.players[state.present.winner].name,
            members: [state.present.winner],
            prize: state.present.prize
          },
      can_open_present?:
        state.phase == :present and state.present.winner == viewer and
          is_nil(state.present.prize),
      word_choices:
        if(state.phase == :word_choice and viewer == state.drawer_id,
          do: state.word_choices,
          else: []
        ),
      word: project_word(state.word, state.revealed_indices, visible),
      word_visible?: visible,
      correct_guesses: MapSet.new(Map.keys(state.correct_guesses)),
      revealed_indices: state.revealed_indices,
      score_gains: if(state.phase == :turn_reveal, do: state.score_gains, else: %{}),
      current_drawing: state.current_drawing,
      drawing_vote: Map.get(state.drawing_votes, viewer),
      final_players: if(result, do: result.players, else: %{}),
      final_player_order: if(result, do: result.player_order, else: []),
      final_drawings: if(result, do: result.drawings, else: []),
      score_history: if(result, do: result.score_history, else: []),
      feed: state.feed.events |> Enum.map(&Feed.format(&1, viewer)) |> Enum.reject(&is_nil/1)
    }
  end

  def hint_schedule(word, length) do
    n = div(length(letter_positions(word)), 2)
    for k <- 1..n//1, do: trunc(length * 1000 * (0.35 + 0.55 * (k - 0.5) / n))
  end

  @doc """
  Offers word choices, refilling the word list once every word has been used
  so a game only ends by finishing its rounds. Returns the choices and the
  used words to keep.
  """
  def word_choices(state, context) do
    options = [
      custom_words: state.custom_words,
      include_default_words: state.include_default_words,
      word_list: state.word_list
    ]

    case context.word_choices.(3, state.used_words, options) do
      [] -> {context.word_choices.(3, MapSet.new(), options), MapSet.new()}
      choices -> {choices, state.used_words}
    end
  end

  defp enter_word_choice(state, context) do
    {choices, used_words} = word_choices(state, context)
    state = choose_constraint(%{state | used_words: used_words}, context)

    # Only an empty word list leaves nothing to offer.
    if choices == [],
      do: game_ended(state, context.roster, true),
      else: begin_choice(state, choices, context.roster)
  end

  defp begin_choice(state, choices, roster) do
    state = %{
      state
      | phase: :word_choice,
        spin_started_at: nil,
        word_choices: choices,
        word: nil,
        drawing_votes: %{},
        correct_guesses: %{},
        revealed_indices: [],
        pending_hint_delays: []
    }

    {feed, _} = Feed.new_turn(state.feed, state.drawer_id, roster.players[state.drawer_id].name)

    {%{state | feed: feed},
     [:cancel_hint_timeout, {:schedule_phase_timeout, :word_choice, 10_000}]}
  end

  defp enter_playing(state, word) do
    offsets = hint_schedule(word, state.turn_length)
    deltas = elem(Enum.map_reduce(offsets, 0, fn x, p -> {x - p, x} end), 0)

    state = %{
      state
      | phase: :playing,
        # Stable from the first stroke, so votes and history can refer to this drawing.
        drawing_id: Ecto.UUID.generate(),
        word: word,
        used_words: MapSet.put(state.used_words, word),
        word_choices: [],
        current_drawing: [],
        correct_guesses: %{},
        revealed_indices: [],
        pending_hint_delays: deltas
    }

    case deltas do
      [delay | rest] ->
        {%{state | pending_hint_delays: rest},
         [
           {:schedule_phase_timeout, :playing, state.turn_length * 1000},
           {:schedule_hint_timeout, :reveal_hint, delay}
         ]}

      [] ->
        {state,
         [{:schedule_phase_timeout, :playing, state.turn_length * 1000}, :cancel_hint_timeout]}
    end
  end

  defp schedule_hint(%{pending_hint_delays: [delay | rest]} = state),
    do:
      ok(%{state | pending_hint_delays: rest}, :ok, [
        {:schedule_hint_timeout, :reveal_hint, delay}
      ])

  defp schedule_hint(state), do: ok(state, :ok, [:cancel_hint_timeout])

  defp enter_reveal(state, context) do
    active_order =
      Enum.filter(context.roster.player_order, &active?(state, &1))

    gains =
      Scoring.calculate_round_scores(
        state.correct_guesses,
        state.drawer_id,
        active_order,
        state.turn_length
      )
      |> Map.filter(fn {id, _} -> Map.has_key?(state.scores, id) end)

    scores = Map.new(state.scores, fn {id, score} -> {id, score + Map.get(gains, id, 0)} end)

    drawing = %{
      id: state.drawing_id,
      drawer_id: state.drawer_id,
      word: state.word,
      round_number: state.current_round + 1,
      constraint: state.constraint,
      thumbs_up: Enum.count(state.drawing_votes, fn {_, vote} -> vote == :up end),
      thumbs_down: Enum.count(state.drawing_votes, fn {_, vote} -> vote == :down end),
      ops: DrawingShare.compact_ops(state.current_drawing)
    }

    {feed, _} = Feed.word_revealed(state.feed, state.word)

    {%{
       state
       | phase: :turn_reveal,
         spin_started_at: nil,
         drawn_this_round: MapSet.put(state.drawn_this_round, state.drawer_id),
         final_drawings: state.final_drawings ++ [drawing],
         score_gains: gains,
         scores: scores,
         score_history: state.score_history ++ [scores],
         feed: feed,
         pending_hint_delays: []
     }, [:cancel_hint_timeout, {:schedule_phase_timeout, :turn_reveal, 5_000}]}
  end

  defp next_turn(state, context) do
    participants = Map.new(state.participants, fn {id, _} -> {id, :active} end)

    state = %{state | score_gains: %{}, participants: participants}

    next =
      Enum.find(
        context.roster.player_order,
        &(active?(state, &1) and not MapSet.member?(state.drawn_this_round, &1) and
            online?(context.roster, &1))
      )

    cond do
      next ->
        enter_word_choice(%{state | drawer_id: next}, context)

      winner = state.presents && round_winner(state, context) ->
        {%{state | phase: :present, present: %{winner: winner, prize: nil}},
         [:cancel_hint_timeout, {:schedule_phase_timeout, :present, @present_wait_ms}]}

      true ->
        next_round(state, context)
    end
  end

  defp next_round(state, context) do
    cond do
      state.current_round + 1 >= state.round_count ->
        game_ended(state, context.roster, true)

      first =
          Enum.find(
            context.roster.player_order,
            &(active?(state, &1) and online?(context.roster, &1))
          ) ->
        enter_word_choice(
          %{
            state
            | current_round: state.current_round + 1,
              spin_holder: award_spin(state, context),
              drawn_this_round: MapSet.new(),
              round_scores: state.scores,
              drawer_id: first
          },
          context
        )

      true ->
        game_ended(state, context.roster, false)
    end
  end

  def prizes, do: @prizes

  defp round_winner(state, context) do
    gains =
      for id <- context.roster.player_order,
          active?(state, id),
          do: {id, state.scores[id] - Map.get(state.round_scores, id, 0)}

    best = gains |> Enum.map(&elem(&1, 1)) |> Enum.max(fn -> 0 end)
    if best > 0, do: choose(context, for({id, gain} <- gains, gain == best, do: id))
  end

  defp open_present(state, context) do
    prize = choose(context, @prizes)
    winner = state.present.winner
    scores = Map.update!(state.scores, winner, &(&1 + prize.points))
    name = context.roster.players[winner].name
    {feed, _} = Feed.present_opened(state.feed, name, prize)

    {%{
       state
       | present: %{state.present | prize: prize},
         scores: scores,
         score_history: List.replace_at(state.score_history, -1, scores),
         feed: feed
     }, [{:schedule_phase_timeout, :present, @present_reveal_ms}]}
  end

  defp game_ended(state, roster, completed?) do
    players =
      Map.new(roster.players, fn {id, p} ->
        drawings = Enum.filter(state.final_drawings, &(&1.drawer_id == id))

        {id,
         p
         |> Map.take([:id, :name, :avatar])
         |> Map.put(:score, Map.fetch!(state.scores, id))
         |> Map.put(:thumbs_up, Enum.sum(Enum.map(drawings, & &1.thumbs_up)))
         |> Map.put(:thumbs_down, Enum.sum(Enum.map(drawings, & &1.thumbs_down)))}
      end)

    {%{
       state
       | phase: :game_ended,
         spin_holder: nil,
         spin_started_at: nil,
         pending_hint_delays: [],
         final_result: %{
           players: players,
           player_order: roster.player_order,
           drawings: state.final_drawings,
           score_history: state.score_history,
           round_count: state.round_count,
           departed_scores: state.departed_scores,
           # False when the game stopped because nobody was left to draw.
           completed?: completed?
         }
     }, [:cancel_phase_timeout, :cancel_hint_timeout]}
  end

  @doc """
  The saved lobby record of a finished game: everyone ranked by score, with
  players who left kept unranked.
  """
  def history(result) do
    scores = Map.new(result.player_order, &{&1, result.players[&1].score})
    placements = GameHistory.placements(scores)

    present =
      Enum.map(result.player_order, fn id ->
        %{
          seat_id: id,
          score: scores[id],
          placement: placements[id],
          team: nil,
          score_history: Enum.map(result.score_history, &Map.get(&1, id, 0))
        }
      end)

    departed =
      Enum.map(result.departed_scores, fn {id, score} ->
        %{seat_id: id, score: score, placement: nil, team: nil, score_history: nil}
      end)

    %{
      details: %ScribbleResult{round_count: result.round_count},
      completed?: result.completed? and result.drawings != [],
      players: present ++ departed,
      drawings: GameHistory.drawings(result.drawings)
    }
  end

  defp reconcile_completion(state, id, context),
    do:
      if(
        state.phase == :playing and id != state.drawer_id and
          all_online_guessed?(state, context.roster),
        do: enter_reveal(state, context),
        else: {state, []}
      )

  defp all_online_guessed?(state, roster) do
    ids =
      Enum.filter(
        roster.player_order,
        &(&1 != state.drawer_id and active?(state, &1) and online?(roster, &1))
      )

    ids != [] and Enum.all?(ids, &Map.has_key?(state.correct_guesses, &1))
  end

  defp active?(%{participants: participants}, id), do: active?(participants, id)
  defp active?(participants, id), do: Map.get(participants, id) == :active

  defp spin_available?(state, actor, roster) do
    state.spin_enabled and state.phase == :playing and not is_nil(actor) and
      state.spin_holder == actor and actor != state.drawer_id and active?(state, actor) and
      online?(roster, actor) and online_count(roster) >= 3 and
      not Map.has_key?(state.correct_guesses, actor) and state.constraint != :rotating_canvas
  end

  defp award_spin(state, context) do
    eligible =
      Enum.filter(
        context.roster.player_order,
        &(active?(state, &1) and online?(context.roster, &1))
      )

    scores = Enum.map(eligible, &Map.fetch!(state.scores, &1))

    if state.spin_enabled and length(eligible) >= 3 and length(Enum.uniq(scores)) > 1 do
      lowest = Enum.min(scores)
      choose(context, Enum.filter(eligible, &(state.scores[&1] == lowest)))
    end
  end

  defp online?(roster, id), do: roster.players[id].connected
  defp online_count(roster), do: Enum.count(roster.players, fn {_, p} -> p.connected end)
  defp choose(context, candidates), do: context.select_candidate.(candidates)

  defp choose_constraint(%{game_variant: :constraint_roulette} = state, context) do
    remaining = Map.get(state.remaining_constraints, state.drawer_id, @constraints)
    constraint = choose(context, remaining)

    %{
      state
      | constraint: constraint,
        remaining_constraints:
          Map.put(
            state.remaining_constraints,
            state.drawer_id,
            List.delete(remaining, constraint)
          )
    }
  end

  defp choose_constraint(state, _context), do: %{state | constraint: nil}

  defp constraint_event_allowed?(%{constraint: :single_stroke} = state, event) do
    type = event["event_type"]
    stroke_started? = Enum.any?(state.current_drawing, &(&1["event_type"] == "start"))
    stroke_ended? = Enum.any?(state.current_drawing, &(&1["event_type"] == "end"))

    case type do
      "start" -> not stroke_started?
      type when type in ["draw", "end"] -> stroke_started? and not stroke_ended?
      _ -> false
    end
  end

  defp constraint_event_allowed?(%{constraint: :straight_lines} = state, event) do
    open_line? =
      Enum.count(state.current_drawing, &(&1["event_type"] == "start")) >
        Enum.count(state.current_drawing, &(&1["event_type"] == "end"))

    case event["event_type"] do
      "start" -> not open_line?
      "end" -> open_line?
      type when type in ["undo", "clear"] -> true
      _ -> false
    end
  end

  defp constraint_event_allowed?(%{constraint: constraint}, %{"event_type" => "fill"})
       when constraint in [:big_brush, :fading_ink], do: false

  defp constraint_event_allowed?(_state, _event), do: true

  defp constrain_event(:big_brush, %{"event_type" => type} = event, _now)
       when type in ["start", "draw", "end"], do: Map.put(event, "line_width", 45)

  defp constrain_event(:fading_ink, event, now),
    do: Map.put(event, "drawn_at", DateTime.to_unix(now, :millisecond))

  defp constrain_event(_constraint, event, _now), do: event

  defp transition(_old, {new, timers}, reply), do: ok(new, reply, timers)

  defp ok(state, reply \\ :ok, timers \\ [], status \\ nil, delta \\ nil) do
    status =
      status ||
        if(state.phase == :game_ended, do: {:finished, state.final_result}, else: :continue)

    {:ok, %{state: state, reply: reply, timers: timers, status: status, drawing_delta: delta}}
  end

  defp undo(events) do
    idx =
      events
      |> Enum.reverse()
      |> Enum.find_index(&(&1["event_type"] in ["start", "fill", "clear"]))

    if idx, do: Enum.take(events, length(events) - idx - 1), else: events
  end

  defp letter_positions(word),
    do:
      word
      |> String.graphemes()
      |> Enum.with_index()
      |> Enum.filter(fn {c, _} -> c =~ ~r/[a-zA-Z]/ end)
      |> Enum.map(&elem(&1, 1))

  defp project_word(nil, _, _), do: nil
  defp project_word(word, _, true), do: word

  defp project_word(word, indices, false),
    do: Flamingo.Words.mask(word, indices)

  defp correct?(guess, word) do
    pattern =
      word
      |> String.downcase()
      |> String.graphemes()
      |> Enum.map_join(fn char ->
        if char =~ ~r/^[\p{P}\p{S}]+$/u,
          do: " *[\\p{P}\\p{S}]? *",
          else: Regex.escape(char)
      end)

    Regex.match?(Regex.compile!("\\A#{pattern}\\z", "u"), String.downcase(String.trim(guess)))
  end

  defp normalize(t), do: t |> String.downcase() |> String.replace(~r/[^\p{L}\p{N}]/u, "")

  defp close?(a, b) do
    x = String.graphemes(normalize(a))
    y = String.graphemes(normalize(b))
    longer = if(length(x) > length(y), do: x, else: y)
    shorter = if(length(x) > length(y), do: y, else: x)

    x != y and
      ((length(x) == length(y) and
          Enum.zip(x, y) |> Enum.count(fn {left, right} -> left != right end) == 1) or
         (abs(length(x) - length(y)) == 1 and
            Enum.any?(0..max(length(x), length(y)), fn i ->
              List.delete_at(longer, i) == shorter
            end)))
  end
end
