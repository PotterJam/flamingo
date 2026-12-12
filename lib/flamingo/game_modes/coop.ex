defmodule Flamingo.GameModes.Coop do
  @moduledoc """
  Simultaneous team races on one word, using Scribble for each private canvas
  and guessing turn. One team's drawer picks the word each round, rotating
  through the teams; chat and correct guesses are shared like Classic.
  """

  alias Flamingo.{Feed, GameHistory, GameSettings, Scoring}
  alias Flamingo.GameModes.Scribble

  @shared_events [:guess, :close_guess, :correct_guess, :drawing_vote]

  # Long enough to look over every team's drawing before the next turn.
  @reveal_ms 15_000
  @present_wait_ms 15_000
  @present_reveal_ms 6_000
  @jumper_word "Christmas jumper"
  @jumper_bonus 300

  def new do
    Map.merge(GameSettings.defaults(), %{
      phase: :lobby,
      round_count: 3,
      current_round: 0,
      teams: %{},
      team_scores: %{},
      score_history: [],
      games: %{},
      picking_team: nil,
      word_choices: [],
      completed: %{},
      gains: %{},
      used_words: MapSet.new(),
      hint_times: %{},
      presents: false,
      present: nil,
      jumper: false,
      jumper_votes: %{},
      final_drawings: [],
      final_result: nil,
      feed: Feed.new()
    })
  end

  def admit_member(state, candidate, _context) do
    {feed, _} = Feed.player_joined(state.feed, candidate.id, candidate.name)
    ok(%{state | feed: feed})
  end

  def start(state, settings, context) do
    rounds = Map.get(settings, :round_count, state.round_count)
    presents = Map.get(settings, :presents, state.presents)
    jumper = Map.get(settings, :jumper, state.jumper)
    ids = Enum.filter(context.roster.player_order, &context.roster.players[&1].connected)

    with true <- context.actor_id == context.roster.host_id || {:error, :not_host},
         true <- length(ids) >= 2 || {:error, :not_enough_players},
         true <- rounds in 1..5 || {:error, :invalid_round_count},
         true <- is_boolean(presents) || {:error, :invalid_presents},
         true <- is_boolean(jumper) || {:error, :invalid_jumper},
         {:ok, shared} <- GameSettings.validate(settings, state) do
      teams =
        ids
        |> Enum.with_index()
        |> Map.new(fn {id, index} -> {id, min(div(index, 2) + 1, div(length(ids), 2))} end)

      state = Map.merge(state, shared)

      state = %{
        state
        | teams: teams,
          round_count: rounds,
          presents: presents,
          jumper: jumper and length(ids) >= 4,
          team_scores: Map.new(Map.values(teams), &{&1, 0})
      }

      begin_round(state, context)
    else
      {:error, _} = error -> error
    end
  end

  def command(state, actor, {:select_word, _} = command, context) do
    team = state.teams[actor]

    cond do
      state.phase != :word_choice or is_nil(state.games[team]) ->
        {:error, :not_word_choice}

      team != state.picking_team ->
        {:error, :not_drawer}

      true ->
        case Scribble.command(
               state.games[team],
               actor,
               command,
               team_context(state, team, context)
             ) do
          {:ok, result} -> choose_word(state, result.state.word, context)
          other -> other
        end
    end
  end

  # During the reveal anyone can rate any team's drawing except their own.
  def command(state, actor, {:vote_drawing, team, vote}, context) when vote in [:up, :down] do
    game = state.games[team]

    cond do
      state.phase != :turn_reveal or jumper_round?(state) or is_nil(game) ->
        {:error, :not_turn_reveal}

      actor == game.drawer_id ->
        {:error, :drawer_cannot_vote}

      Map.get(game.drawing_votes, actor) == vote ->
        ok(state)

      true ->
        name = context.roster.players[actor].name
        {feed, _} = Feed.add(state.feed, {:drawing_vote, actor, name, vote, team})
        state = %{state | feed: feed}
        votes = Map.put(game.drawing_votes, actor, vote)

        drawings =
          List.update_at(game.final_drawings, -1, fn drawing ->
            %{
              drawing
              | thumbs_up: Enum.count(votes, fn {_, vote} -> vote == :up end),
                thumbs_down: Enum.count(votes, fn {_, vote} -> vote == :down end)
            }
          end)

        ok(put_in(state.games[team], %{game | drawing_votes: votes, final_drawings: drawings}))
    end
  end

  def command(state, actor, :open_present, context) do
    if state.phase == :present and state.teams[actor] == state.present.team and
         is_nil(state.present.prize),
       do: open_present(state, context),
       else: {:error, :present_unavailable}
  end

  def command(state, actor, {:rate_jumper, team, stars}, _context) when stars in 1..5 do
    cond do
      state.phase != :turn_reveal or not jumper_round?(state) or
          not Map.has_key?(state.games, team) ->
        {:error, :not_jumper_vote}

      state.teams[actor] == team ->
        {:error, :own_team}

      true ->
        ok(put_in(state.jumper_votes[{team, actor}], stars))
    end
  end

  def command(state, actor, command, context) do
    team = state.teams[actor]
    game = state.games[team]

    cond do
      is_nil(game) ->
        {:error, :spectator}

      jumper_round?(state) and not match?({:draw, _}, command) ->
        {:error, :not_guessing}

      state.phase not in [:playing, :turn_reveal] ->
        {:error, :not_playing}

      game.phase != :playing and not match?({:vote_drawing, _}, command) ->
        if match?({:draw, _}, command), do: :ignored, else: {:error, :team_finished}

      true ->
        case Scribble.command(game, actor, command, team_context(state, team, context)) do
          {:ok, result} ->
            state = put_in(state.games[team], result.state) |> relay_feed(game, result.state)

            if result.reply == :correct do
              state = %{state | completed: Map.put(state.completed, team, context.now)}
              state = finish_team(state, team, context) |> update_scores()

              if all_finished?(state),
                do: reveal(state, context, :correct),
                else: ok(state, :correct)
            else
              {:ok,
               Map.put(
                 %{result | state: state, timers: [], status: :continue},
                 :drawing_scope,
                 {:players, team_ids(state, team, context.roster)}
               )}
            end

          other ->
            other
        end
    end
  end

  def timeout(%{phase: :word_choice} = state, :word_choice, context),
    do: choose_word(state, context.select_candidate.(state.word_choices), context)

  def timeout(%{phase: :playing} = state, :playing, context), do: reveal(state, context)

  def timeout(%{phase: :turn_reveal} = state, :turn_reveal, context) do
    drawings =
      Enum.flat_map(Enum.sort(state.games), fn {_, game} ->
        Enum.map(game.final_drawings, &%{&1 | round_number: state.current_round + 1})
      end)

    jumper? = jumper_round?(state)
    state = %{state | final_drawings: state.final_drawings ++ drawings}
    state = if jumper?, do: award_jumper(state), else: state
    state = %{state | score_history: state.score_history ++ [state.team_scores]}

    cond do
      jumper? ->
        ok(%{state | phase: :jumper_results}, :ok, [
          {:schedule_phase_timeout, :jumper_results, 6_000}
        ])

      team = state.presents && round_winner(state, context) ->
        ok(%{state | phase: :present, present: %{team: team, prize: nil}}, :ok, [
          :cancel_hint_timeout,
          {:schedule_phase_timeout, :present, @present_wait_ms}
        ])

      true ->
        next_round(state, context)
    end
  end

  def timeout(%{phase: :jumper_results} = state, :jumper_results, context),
    do: finish_game(state, context.roster, true)

  def timeout(%{phase: :present, present: %{prize: nil}} = state, :present, context),
    do: open_present(state, context)

  def timeout(%{phase: :present} = state, :present, context),
    do: next_round(%{state | present: nil}, context)

  def timeout(%{phase: :playing} = state, :reveal_hint, context) do
    state =
      Enum.reduce(state.hint_times, state, fn {team, times}, acc ->
        {due, remaining} = Enum.split_while(times, &(DateTime.compare(&1, context.now) != :gt))

        acc =
          Enum.reduce(due, acc, fn _, acc ->
            case Scribble.timeout(acc.games[team], :reveal_hint, team_context(acc, team, context)) do
              {:ok, result} -> put_in(acc.games[team], result.state)
              _ -> acc
            end
          end)

        put_in(acc.hint_times[team], remaining)
      end)

    ok(state, :ok, hint_timer(state, context.now))
  end

  def timeout(_, _, _), do: :ignored

  # Like Scribble, a brief disconnect (such as a refresh) keeps the team racing;
  # only removal after the grace period ends a team's turn.
  def connection_changed(state, _, _, _), do: ok(state)

  def remove_member(state, id, removed, context) do
    {feed, _} = Feed.player_left(state.feed, id, removed.name)
    state = %{state | feed: feed}
    team = state.teams[id]
    game = state.games[team]
    remaining = team_ids(state, team, context.roster)

    cond do
      match?(%{team: ^team, prize: nil}, state.present) and remaining == [] ->
        next_round(%{state | present: nil}, context)

      state.phase not in [:word_choice, :playing] or is_nil(game) ->
        ok(state)

      id != game.drawer_id and (jumper_round?(state) or remaining != [game.drawer_id]) ->
        ok(state)

      # Before drawing starts, a team that can no longer play sits the round out;
      # if it was choosing, the word is picked for everyone.
      state.phase == :word_choice ->
        state = %{state | games: Map.delete(state.games, team)}

        if team == state.picking_team,
          do: choose_word(state, context.select_candidate.(state.word_choices), context),
          else: ok(state)

      true ->
        state = finish_team(state, team, context)
        if all_finished?(state), do: reveal(state, context), else: ok(state)
    end
  end

  def view(state, viewer, roster) do
    team = state.teams[viewer]
    game = state.games[team]
    child = game || Scribble.new()

    local_roster =
      if game,
        do: team_roster(state, team, roster),
        else: %{roster | players: %{}, player_order: []}

    view = Scribble.view(child, viewer, local_roster)
    result = state.final_result
    players = Map.new(roster.players, fn {id, player} -> {id, Map.put(player, :score, 0)} end)
    picker = state.games[state.picking_team]

    # Everyone sees every vote; a vote on another team's drawing names that team
    # and does not flash this viewer's canvas.
    feed =
      state.feed.events
      |> Enum.map(fn
        # A reveal vote names the team whose drawing it rates.
        %{event: {:drawing_vote, _id, name, vote, voted_team}} = entry ->
          verb = if vote == :up, do: "liked", else: "disliked"

          whose =
            if voted_team == team, do: "your team's", else: "Team #{voted_team}'s"

          %{
            id: entry.id,
            kind: if(vote == :up, do: :like, else: :dislike),
            text: "#{name} #{verb} #{whose} drawing",
            own_drawing?: false
          }

        %{event: {:drawing_vote, id, name, vote}} = entry ->
          if state.teams[id] == team do
            Feed.format(entry, viewer)
          else
            verb = if vote == :up, do: "liked", else: "disliked"

            entry
            |> Feed.format(viewer)
            |> Map.merge(%{
              text: "#{name} #{verb} Team #{state.teams[id]}'s drawing",
              own_drawing?: false
            })
          end

        entry ->
          Feed.format(entry, viewer)
      end)
      |> Enum.reject(&is_nil/1)

    view =
      if jumper_round?(state),
        do: %{view | word: @jumper_word, word_visible?: true},
        else: view

    Map.merge(view, %{
      mode: :coop,
      game_variant: :coop,
      phase: state.phase,
      participation: if(game, do: :active, else: :spectator),
      players: players,
      player_order: roster.player_order,
      host_id: roster.host_id,
      teams: if(result, do: result.teams, else: Map.take(state.teams, roster.player_order)),
      team_scores: state.team_scores,
      team_gains: state.gains,
      team_drawers: Enum.map(state.games, fn {_, game} -> game.drawer_id end),
      word_picker_id: picker && picker.drawer_id,
      word_choices: if(team == state.picking_team, do: view.word_choices, else: []),
      correct_guesses:
        state.games
        |> Map.values()
        |> Enum.flat_map(&Map.keys(&1.correct_guesses))
        |> MapSet.new(),
      feed: feed,
      team_finished?: game != nil and game.phase == :turn_reveal,
      team_reveals:
        if(state.phase in [:turn_reveal, :jumper_results],
          do: team_reveals(state, viewer),
          else: []
        ),
      can_guess?:
        game != nil and game.phase == :playing and state.phase == :playing and
          viewer != game.drawer_id and not jumper_round?(state),
      jumper?: jumper_round?(state),
      present:
        state.present &&
          %{
            name: "Team #{state.present.team}",
            members: team_ids(state, state.present.team, roster),
            prize: state.present.prize
          },
      can_open_present?:
        state.phase == :present and state.teams[viewer] == state.present.team and
          is_nil(state.present.prize),
      current_round: state.current_round,
      round_count: state.round_count + if(state.jumper, do: 1, else: 0),
      turn_length: state.turn_length,
      word_list: state.word_list,
      score_gains: %{},
      final_players: if(result, do: result.players, else: %{}),
      final_player_order: if(result, do: result.player_order, else: []),
      final_drawings: if(result, do: result.drawings, else: []),
      score_history: if(result, do: result.score_history, else: [])
    })
  end

  defp team_reveals(state, viewer) do
    state.games
    |> Enum.map(fn {team, game} ->
      drawing = List.last(game.final_drawings, %{ops: []})

      %{
        team: team,
        drawer_id: game.drawer_id,
        word: game.word,
        ops: drawing.ops,
        vote: Map.get(game.drawing_votes, viewer),
        gain: Map.get(state.gains, team, 0),
        stars: Map.get(state.jumper_votes, {team, viewer}, 0),
        average: if(state.phase == :jumper_results, do: average(state, team))
      }
    end)
    |> Enum.sort_by(&{-&1.gain, &1.team})
  end

  defp begin_round(state, context) do
    {choices, used_words} =
      if jumper_round?(state),
        do: {[@jumper_word], state.used_words},
        else: Scribble.word_choices(state, context)

    state = %{state | used_words: used_words}

    games =
      state.team_scores
      |> Map.keys()
      |> Enum.sort()
      |> Enum.flat_map(fn team ->
        ids =
          team_ids(state, team, context.roster)
          |> Enum.filter(&context.roster.players[&1].connected)

        if length(ids) >= 2 and choices != [] do
          drawer = Enum.at(ids, rem(state.current_round, length(ids)))
          roster = team_roster(state, team, context.roster)

          roster = %{
            roster
            | host_id: drawer,
              player_order: [drawer | List.delete(roster.player_order, drawer)]
          }

          local = %{
            context
            | roster: roster,
              actor_id: drawer,
              word_choices: fn _, _, _ -> choices end
          }

          child =
            Enum.reduce(roster.player_order, Scribble.new(), fn id, child ->
              {:ok, result} = Scribble.admit_member(child, roster.players[id], local)
              result.state
            end)

          {:ok, result} =
            Scribble.start(
              child,
              Map.take(state, [:turn_length, :custom_words, :include_default_words, :word_list]),
              local
            )

          [{team, result.state}]
        else
          []
        end
      end)
      |> Map.new()

    teams = games |> Map.keys() |> Enum.sort()

    state = %{
      state
      | games: games,
        picking_team:
          if(teams != [], do: Enum.at(teams, rem(state.current_round, length(teams)))),
        word_choices: choices,
        completed: %{},
        gains: %{},
        hint_times: %{},
        jumper_votes: %{},
        phase: :word_choice
    }

    cond do
      jumper_round?(state) and map_size(games) < 2 ->
        finish_game(%{state | jumper: false}, context.roster, true)

      games == %{} ->
        finish_game(state, context.roster, false)

      jumper_round?(state) ->
        games = Map.new(games, fn {team, game} -> {team, %{game | constraint: :jumper}} end)
        choose_word(%{state | games: games}, @jumper_word, context)

      true ->
        ok(state, :ok, [:cancel_hint_timeout, {:schedule_phase_timeout, :word_choice, 10_000}])
    end
  end

  defp jumper_round?(state), do: state.jumper and state.current_round == state.round_count

  defp next_round(state, context) do
    last = if state.jumper, do: state.round_count, else: state.round_count - 1

    if state.current_round < last,
      do: begin_round(%{state | current_round: state.current_round + 1}, context),
      else: finish_game(state, context.roster, true)
  end

  defp round_winner(state, context) do
    best = state.gains |> Map.values() |> Enum.max(fn -> 0 end)

    winners =
      for {team, ^best} <- Enum.sort(state.gains),
          best > 0 and team_ids(state, team, context.roster) != [],
          do: team

    if winners != [], do: context.select_candidate.(winners)
  end

  defp open_present(state, context) do
    prize = context.select_candidate.(Scribble.prizes())
    team = state.present.team
    scores = Map.update!(state.team_scores, team, &(&1 + prize.points))
    {feed, _} = Feed.present_opened(state.feed, "Team #{team}", prize)

    ok(
      %{
        state
        | present: %{state.present | prize: prize},
          team_scores: scores,
          score_history: List.replace_at(state.score_history, -1, scores),
          feed: feed
      },
      :ok,
      [{:schedule_phase_timeout, :present, @present_reveal_ms}]
    )
  end

  defp average(state, team) do
    ratings = for {{^team, _}, stars} <- state.jumper_votes, do: stars
    if ratings != [], do: Enum.sum(ratings) / length(ratings)
  end

  defp award_jumper(state) do
    rated = for team <- Map.keys(state.games), score = average(state, team), do: {team, score}
    best = rated |> Enum.map(&elem(&1, 1)) |> Enum.max(fn -> nil end)
    gains = for {team, ^best} <- rated, into: %{}, do: {team, @jumper_bonus}
    scores = Map.merge(state.team_scores, gains, fn _, score, gain -> score + gain end)
    %{state | team_scores: scores, gains: gains}
  end

  # Every team draws the word the picking team chose.
  defp choose_word(state, word, context) do
    games =
      Map.new(state.games, fn {team, game} ->
        if game.phase == :word_choice do
          {:ok, result} =
            Scribble.command(
              game,
              game.drawer_id,
              {:select_word, word},
              team_context(state, team, context)
            )

          {team, result.state}
        else
          {team, game}
        end
      end)

    begin_playing(%{state | games: games, word_choices: []}, context)
  end

  defp all_finished?(state),
    do: Enum.all?(state.games, fn {_, game} -> game.phase == :turn_reveal end)

  defp begin_playing(state, context) do
    hints =
      Map.new(state.games, fn {team, game} ->
        {team,
         if(game.phase == :playing and not jumper_round?(state),
           do:
             Enum.map(
               Scribble.hint_schedule(game.word, state.turn_length),
               &DateTime.add(context.now, &1, :millisecond)
             ),
           else: []
         )}
      end)

    state = %{
      state
      | phase: :playing,
        hint_times: hints,
        used_words:
          Enum.reduce(state.games, state.used_words, fn {_, game}, used ->
            MapSet.put(used, game.word)
          end)
    }

    if all_finished?(state),
      do: reveal(state, context),
      else:
        ok(state, :ok, [
          {:schedule_phase_timeout, :playing, state.turn_length * 1000}
          | hint_timer(state, context.now)
        ])
  end

  defp finish_team(state, team, context) do
    if state.games[team].phase == :playing do
      {:ok, result} =
        Scribble.timeout(state.games[team], :playing, team_context(state, team, context))

      put_in(state.games[team], result.state)
    else
      state
    end
  end

  defp update_scores(state) do
    gains = Scoring.calculate_guesser_scores(state.completed, state.turn_length)

    scores =
      Map.new(state.team_scores, fn {team, score} ->
        {team, score - Map.get(state.gains, team, 0) + Map.get(gains, team, 0)}
      end)

    %{state | gains: gains, team_scores: scores}
  end

  defp reveal(state, context, reply \\ :ok) do
    state = Enum.reduce(Map.keys(state.games), state, &finish_team(&2, &1, context))

    state =
      case Enum.find_value(state.games, fn {_, game} -> game.word end) do
        @jumper_word when state.jumper and state.current_round == state.round_count -> state
        nil -> state
        word -> %{state | feed: elem(Feed.word_revealed(state.feed, word), 0)}
      end

    ok(%{state | phase: :turn_reveal, hint_times: %{}}, reply, [
      :cancel_hint_timeout,
      {:schedule_phase_timeout, :turn_reveal, @reveal_ms}
    ])
  end

  defp finish_game(state, roster, completed?) do
    teams = Map.take(state.teams, roster.player_order)

    players =
      Map.new(roster.players, fn {id, player} ->
        drawings = Enum.filter(state.final_drawings, &(&1.drawer_id == id))

        {id,
         player
         |> Map.take([:id, :name, :avatar])
         |> Map.merge(%{
           score: 0,
           thumbs_up: Enum.sum(Enum.map(drawings, & &1.thumbs_up)),
           thumbs_down: Enum.sum(Enum.map(drawings, & &1.thumbs_down))
         })}
      end)

    order = Enum.sort_by(roster.player_order, &(-Map.get(state.team_scores, teams[&1], 0)))

    result = %{
      players: players,
      player_order: order,
      drawings: state.final_drawings,
      teams: teams,
      team_scores: state.team_scores,
      score_history: state.score_history,
      round_count: state.round_count + if(state.jumper, do: 1, else: 0),
      departed_teams: Map.drop(state.teams, roster.player_order),
      # False when no team had enough players left to keep going.
      completed?: completed?
    }

    ok(%{state | phase: :game_ended, final_result: result}, :ok, [
      :cancel_phase_timeout,
      :cancel_hint_timeout
    ])
  end

  @doc """
  The saved lobby record of a finished game. Every member of a team shares its
  score and placing; players who left keep their team's score unranked, and
  watchers who joined without a team are left out.
  """
  def history(result) do
    placements = GameHistory.placements(result.team_scores)

    present =
      for id <- result.player_order, team = result.teams[id] do
        %{
          seat_id: id,
          score: result.team_scores[team],
          placement: placements[team],
          team: team,
          score_history: Enum.map(result.score_history, &Map.get(&1, team, 0))
        }
      end

    departed =
      for {id, team} <- result.departed_teams do
        %{
          seat_id: id,
          score: result.team_scores[team],
          placement: nil,
          team: team,
          score_history: nil
        }
      end

    %{
      details: %Flamingo.GameHistory.ScribbleResult{round_count: result.round_count},
      completed?: result.completed? and result.drawings != [],
      players: present ++ departed,
      drawings: GameHistory.drawings(result.drawings)
    }
  end

  defp hint_timer(state, now) do
    times = state.hint_times |> Map.values() |> List.flatten()

    case Enum.min_by(times, &DateTime.to_unix(&1, :millisecond), fn -> nil end) do
      nil ->
        [:cancel_hint_timeout]

      time ->
        [{:schedule_hint_timeout, :reveal_hint, max(1, DateTime.diff(time, now, :millisecond))}]
    end
  end

  # Chat is shared across teams; a team's private word reveal is not.
  defp relay_feed(state, old_game, new_game) do
    feed =
      new_game.feed.events
      |> Enum.filter(&(&1.id >= old_game.feed.next_id and elem(&1.event, 0) in @shared_events))
      |> Enum.reduce(state.feed, &elem(Feed.add(&2, &1.event), 0))

    %{state | feed: feed}
  end

  defp team_ids(state, team, roster),
    do: Enum.filter(roster.player_order, &(state.teams[&1] == team and not is_nil(team)))

  defp team_roster(state, team, roster) do
    ids = team_ids(state, team, roster)
    %{roster | players: Map.take(roster.players, ids), player_order: ids}
  end

  defp team_context(state, team, context),
    do: %{context | roster: team_roster(state, team, context.roster)}

  defp ok(state, reply \\ :ok, timers \\ []) do
    {:ok,
     %{
       state: state,
       reply: reply,
       timers: timers,
       drawing_delta: nil,
       status:
         if(state.phase == :game_ended, do: {:finished, state.final_result}, else: :continue)
     }}
  end
end
