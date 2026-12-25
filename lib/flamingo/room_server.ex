defmodule Flamingo.RoomServer do
  # Rooms stop themselves once empty, so only restart one that crashed.
  use GenServer, restart: :transient

  alias Flamingo.GameHistory
  alias Flamingo.Room.{Members, Timing}

  @disconnect_grace_ms 60_000
  @idle_shutdown_ms 5 * 60_000
  @mode_vote_ms 20_000

  defstruct [
    :room_id,
    :saved_lobby,
    :phase_timer,
    :hint_timer,
    :turn_start_time,
    :turn_end_time,
    :idle_timer,
    # The saved lobby a running game will be recorded against, fixed when it starts.
    :recording,
    game_module: nil,
    # The mode picked in the lobby, or playing. Ids and drafts belong to the web
    # layer's mode list; the room only keeps them for every viewer to see.
    game_mode: nil,
    settings_draft: %{},
    mode_vote: nil,
    # Everyone who held a seat during the current game, including leavers, for its record.
    game_seats: %{},
    lifecycle: :lobby,
    members: Members.new(),
    game: nil,
    disconnect_timers: %{},
    connections: %{},
    channels: %{},
    ticker: nil,
    presence: nil
  ]

  def start_link({id, opts}), do: GenServer.start_link(__MODULE__, {id, opts}, name: via(id))
  def start_link(id), do: start_link({id, []})

  def join(id, name, avatar, user_id \\ nil),
    do: call(id, {:join, name, avatar, user_id}, {:error, :not_found})

  def connect(id, token), do: call(id, {:connect, token}, {:error, :not_found})
  def prepare_handoff(id), do: call(id, :prepare_handoff, {:error, :not_found})
  def leave(id), do: call(id, {:leave, self()}, :ok)

  def start_game(id, mode, engine, settings),
    do: GenServer.call(via(id), {:start_game, self(), mode, engine, settings})

  def update_lobby(id, mode, draft),
    do: call(id, {:update_lobby, self(), mode, draft}, {:error, :not_found})

  def make_host(id, seat_id), do: call(id, {:make_host, self(), seat_id}, {:error, :not_found})
  def start_mode_vote(id), do: call(id, {:start_mode_vote, self()}, {:error, :not_found})
  def vote_mode(id, mode), do: call(id, {:vote_mode, self(), mode}, {:error, :not_found})

  def return_to_lobby(id), do: call(id, {:return_to_lobby, self()}, {:error, :not_found})
  def select_word(id, word), do: GenServer.call(via(id), {:select_word, self(), word})
  def draw_event(id, event), do: GenServer.cast(via(id), {:draw_event, self(), event})
  def open_channel(id, token), do: call(id, {:open_channel, token}, {:error, :not_found})
  def input(id, input), do: GenServer.cast(via(id), {:input, self(), input})
  def guess(id, text), do: GenServer.call(via(id), {:guess, self(), text})
  def command(id, command), do: GenServer.call(via(id), {:command, self(), command})
  def snapshot(id), do: call(id, {:snapshot, self()}, {:error, :not_found})
  def save_lobby(id, name), do: call(id, {:save_lobby, self(), name}, {:error, :not_found})
  def presence(id), do: call(id, :presence, :error)

  @doc "Returns the id of the running room for a saved lobby, if any."
  def saved_lobby_room(name) do
    case Registry.lookup(Flamingo.SavedLobbyRegistry, name) do
      [{_pid, room_id}] -> {:ok, room_id}
      [] -> :error
    end
  end

  defp call(id, message, fallback) do
    GenServer.call(via(id), message)
  catch
    :exit, {:noproc, _} -> fallback
  end

  defp via(id), do: {:via, :global, {:flamingo_room, id}}

  # Rooms live on one node, so saved lobby names only need local registration.
  defp register_saved_lobby(name, room_id),
    do: Registry.register(Flamingo.SavedLobbyRegistry, name, room_id)

  @impl true
  def init({id, opts}) do
    case Keyword.get(opts, :saved_lobby) do
      nil ->
        {:ok, schedule_idle_shutdown(%__MODULE__{room_id: id})}

      name ->
        # Another arrival may have opened this saved lobby's room first.
        case register_saved_lobby(name, id) do
          {:ok, _} -> {:ok, schedule_idle_shutdown(%__MODULE__{room_id: id, saved_lobby: name})}
          {:error, {:already_registered, _}} -> :ignore
        end
    end
  end

  @impl true
  def handle_call({:join, name, avatar, user_id}, _from, state) do
    name = String.slice(name, 0, 20)

    case Members.find_by_user(state.members, user_id) do
      # A signed-in player opening a second tab returns to their own seat.
      {:ok, id, token} ->
        {:reply, {:ok, token, snapshot_for(state, id)}, state}

      :error ->
        add_member(state, name, avatar, user_id)
    end
  end

  def handle_call({:connect, token}, {pid, _}, state) do
    with {:ok, id} <- Members.resolve(state.members, token),
         {:ok, state, transition} <- connect_pid(state, id, pid) do
      state =
        if transition == :became_online,
          do: connection_transition(state, id, :online),
          else: state

      state = if transition == :became_online, do: commit(state, pid), else: state
      {:reply, {:ok, snapshot_for(state, id)}, state}
    else
      _ -> {:reply, {:error, :not_found}, state}
    end
  end

  def handle_call({:open_channel, token}, {pid, _}, state) do
    case Members.resolve(state.members, token) do
      {:ok, id} ->
        Process.monitor(pid)
        {:reply, {:ok, snapshot_for(state, id)}, put_in(state.channels[pid], id)}

      _ ->
        {:reply, {:error, :not_found}, state}
    end
  end

  def handle_call(:prepare_handoff, {pid, _}, state) do
    case Map.fetch(state.connections, pid) do
      {:ok, connection} ->
        Process.send_after(
          self(),
          {:handoff_timeout, pid, connection.monitor_ref},
          @disconnect_grace_ms
        )

        connections = Map.put(state.connections, pid, Map.put(connection, :handoff, true))
        {:reply, :ok, %{state | connections: connections}}

      :error ->
        {:reply, {:error, :not_found}, state}
    end
  end

  def handle_call({:save_lobby, pid, name}, _, state) do
    actor = player_id(state, pid)

    cond do
      is_nil(actor) ->
        {:reply, {:error, :not_found}, state}

      actor != state.members.host_id ->
        {:reply, {:error, :not_host}, state}

      state.saved_lobby ->
        {:reply, {:error, :already_saved}, state}

      match?({:error, _}, register_saved_lobby(name, state.room_id)) ->
        {:reply, {:error, :already_open}, state}

      true ->
        {:reply, :ok, commit(%{state | saved_lobby: name})}
    end
  end

  def handle_call({:snapshot, pid}, _, state) do
    case player_id(state, pid) do
      nil -> {:reply, {:error, :not_found}, state}
      id -> {:reply, {:ok, snapshot_for(state, id)}, state}
    end
  end

  def handle_call(:presence, _, state), do: {:reply, {:ok, presence_summary(state)}, state}

  def handle_call({:start_game, pid, mode, engine, settings}, _, state),
    do: start_game_call(state, player_id(state, pid), mode, engine, settings)

  def handle_call({:update_lobby, pid, mode, draft}, _, state) do
    actor = player_id(state, pid)

    cond do
      is_nil(actor) -> {:reply, {:error, :not_found}, state}
      actor != state.members.host_id -> {:reply, {:error, :not_host}, state}
      state.lifecycle != :lobby -> {:reply, {:error, :game_in_progress}, state}
      true -> {:reply, :ok, commit(%{state | game_mode: mode, settings_draft: draft}, pid)}
    end
  end

  def handle_call({:make_host, pid, seat_id}, _, state) do
    actor = player_id(state, pid)

    cond do
      is_nil(actor) ->
        {:reply, {:error, :not_found}, state}

      actor != state.members.host_id ->
        {:reply, {:error, :not_host}, state}

      state.lifecycle != :lobby ->
        {:reply, {:error, :game_in_progress}, state}

      true ->
        case Members.put_host(state.members, seat_id) do
          {:ok, members} -> {:reply, :ok, commit(%{state | members: members})}
          {:error, reason} -> {:reply, {:error, reason}, state}
        end
    end
  end

  def handle_call({:start_mode_vote, pid}, _, state) do
    actor = player_id(state, pid)

    cond do
      is_nil(actor) ->
        {:reply, {:error, :not_found}, state}

      actor != state.members.host_id ->
        {:reply, {:error, :not_host}, state}

      state.lifecycle != :lobby ->
        {:reply, {:error, :game_in_progress}, state}

      state.mode_vote ->
        {:reply, {:error, :vote_in_progress}, state}

      true ->
        ref = make_ref()
        Process.send_after(self(), {:mode_vote_end, ref}, @mode_vote_ms)
        ends_at = DateTime.add(DateTime.utc_now(), @mode_vote_ms, :millisecond)
        vote = %{ref: ref, ends_at: ends_at, ballots: %{}}
        {:reply, :ok, commit(%{state | mode_vote: vote})}
    end
  end

  def handle_call({:vote_mode, pid, mode}, _, state) do
    case {player_id(state, pid), state.mode_vote} do
      {nil, _} -> {:reply, {:error, :not_found}, state}
      {_, nil} -> {:reply, {:error, :no_vote}, state}
      {id, _} -> {:reply, :ok, commit(put_in(state.mode_vote.ballots[id], mode))}
    end
  end

  def handle_call({:return_to_lobby, pid}, _, state) do
    actor = player_id(state, pid)

    cond do
      is_nil(actor) ->
        {:reply, {:error, :not_found}, state}

      actor != state.members.host_id ->
        {:reply, {:error, :not_host}, state}

      not match?({:finished, _}, state.lifecycle) ->
        {:reply, {:error, :game_not_finished}, state}

      true ->
        state = state |> cancel_slot(:phase_timer) |> cancel_slot(:hint_timer)

        state =
          %{
            state
            | game: nil,
              game_module: nil,
              lifecycle: :lobby,
              recording: nil,
              game_seats: %{}
          }
          |> commit()

        {:reply, :ok, state}
    end
  end

  def handle_call({:select_word, pid, word}, _, state),
    do: command_call(state, player_id(state, pid), {:select_word, word})

  def handle_call({:guess, pid, text}, _, state),
    do: command_call(state, player_id(state, pid), {:guess, text})

  def handle_call({:command, pid, command}, _, state),
    do: command_call(state, player_id(state, pid), command)

  def handle_call({:leave, pid}, _, state) do
    case player_id(state, pid) do
      nil -> {:reply, :ok, state}
      id -> {:reply, :ok, remove_member(state, id) |> commit()}
    end
  end

  @impl true
  def handle_cast({:input, pid, input}, %{lifecycle: :playing} = state)
      when is_map_key(state.channels, pid),
      do:
        {:noreply,
         %{state | game: state.game_module.input(state.game, state.channels[pid], input)}}

  def handle_cast({:input, _, _}, state), do: {:noreply, state}

  def handle_cast({:draw_event, _, _}, %{lifecycle: :lobby} = state),
    do: {:noreply, state}

  def handle_cast({:draw_event, pid, event}, state) do
    context = context(state)

    actor = player_id(state, pid)

    case state.game_module.command(state.game, actor, {:draw, event}, context) do
      {:ok, result} ->
        Enum.each(state.connections, fn {other, connection} ->
          in_scope? =
            case Map.get(result, :drawing_scope) do
              :actor -> connection.player_id == actor
              {:players, ids} -> connection.player_id in ids
              _ -> true
            end

          deliver? =
            other != pid and in_scope?

          if deliver?, do: send(other, {:draw_event, result.drawing_delta})
        end)

        {:noreply, %{state | game: result.state}}

      _ ->
        {:noreply, state}
    end
  end

  @impl true
  def handle_info(
        {:game_timeout, :phase, key, generation},
        %{phase_timer: %{key: key, generation: generation}} = state
      ),
      do: timeout_transition(state, :phase_timer, key)

  def handle_info(
        {:game_timeout, :hint, key, generation},
        %{hint_timer: %{key: key, generation: generation}} = state
      ),
      do: timeout_transition(state, :hint_timer, key)

  def handle_info({:game_timeout, _, _, _}, state), do: {:noreply, state}

  def handle_info({:tick, ref, n}, %{ticker: %{ref: ref}, lifecycle: :playing} = state) do
    started = System.monotonic_time(:millisecond)
    {status, game} = state.game_module.tick(state.game)
    frame = state.game_module.frame(game)
    Enum.each(state.channels, fn {pid, _} -> send(pid, {:frame, frame}) end)

    state =
      case status do
        :continue when game.phase != state.game.phase ->
          commit(%{state | game: game})

        :continue ->
          %{state | game: game}

        finished ->
          accept(state, %{state: game, status: finished, timers: []}, DateTime.utc_now())
          |> commit()
      end

    timing = Timing.record(state.ticker.timing, state, tick_at(state.ticker, n), started)
    {:noreply, schedule_tick(put_in(state.ticker.timing, timing), n + 1)}
  end

  def handle_info({:tick, ref, _}, %{ticker: %{ref: ref}} = state),
    do: {:noreply, %{state | ticker: nil}}

  def handle_info({:tick, _, _}, state), do: {:noreply, state}

  def handle_info({:DOWN, _, :process, pid, _}, state) when is_map_key(state.channels, pid),
    do: {:noreply, %{state | channels: Map.delete(state.channels, pid)}}

  def handle_info({:mode_vote_end, ref}, %{mode_vote: %{ref: ref, ballots: ballots}} = state),
    do:
      {:noreply,
       commit(%{state | mode_vote: nil, game_mode: vote_winner(ballots, state.game_mode)})}

  def handle_info({:mode_vote_end, _}, state), do: {:noreply, state}

  def handle_info({:remove_player, id, generation}, state) do
    if Map.get(state.disconnect_timers, id) == generation and
         match?({:ok, _}, Members.fetch(state.members, id)) and
         not Members.online?(state.members, id),
       do: {:noreply, remove_member(state, id) |> commit()},
       else: {:noreply, state}
  end

  # An empty room is never resumed: its link or code starts a fresh room instead.
  def handle_info({:idle_shutdown, ref}, %{idle_timer: ref} = state),
    do: {:stop, :normal, state}

  def handle_info({:idle_shutdown, _}, state), do: {:noreply, state}

  def handle_info({:handoff_timeout, pid, ref}, state) do
    case state.connections do
      %{^pid => %{monitor_ref: ^ref, handoff: true} = connection} ->
        Process.demonitor(ref, [:flush])
        connections = Map.put(state.connections, pid, Map.delete(connection, :handoff))
        handle_info({:DOWN, ref, :process, pid, :normal}, %{state | connections: connections})

      _ ->
        {:noreply, state}
    end
  end

  def handle_info({:DOWN, ref, :process, pid, _}, state) do
    case state.connections do
      %{^pid => %{monitor_ref: ^ref, handoff: true}} ->
        # Live navigation stops the old view before the replacement connects.
        # Retain this connection's presence until it is claimed or expires.
        {:noreply, state}

      %{^pid => %{player_id: id, monitor_ref: ^ref}} ->
        {:ok, members, transition} = Members.connection_removed(state.members, id)
        state = %{state | connections: Map.delete(state.connections, pid), members: members}

        if transition == :became_offline,
          do:
            {:noreply,
             state |> mark_disconnected(id) |> connection_transition(id, :offline) |> commit()},
          else: {:noreply, state}

      _ ->
        {:noreply, state}
    end
  end

  defp add_member(state, name, avatar, user_id) do
    id = random(8)
    token = random(32)

    with {:ok, members} <- Members.add(state.members, id, token, name, avatar, user_id),
         {:ok, state} <- admit_member(%{state | members: members}, %{id: id, name: name}) do
      state =
        state
        |> track_game_seat(id)
        |> mark_disconnected(id)
        |> Map.put(:idle_timer, nil)
        |> commit()

      {:reply, {:ok, token, snapshot_for(state, id)}, state}
    else
      {:error, reason} -> {:reply, {:error, reason}, state}
    end
  end

  defp command_call(state, nil, _), do: {:reply, {:error, :not_found}, state}

  defp command_call(%{lifecycle: :lobby} = state, _, _),
    do: {:reply, {:error, :not_playing}, state}

  defp command_call(state, id, command) do
    context = context(state)
    run_call(state, state.game_module.command(state.game, id, command, context), context.now)
  end

  defp start_game_call(state, nil, _mode, _engine, _settings),
    do: {:reply, {:error, :not_found}, state}

  defp start_game_call(state, actor, mode, module, settings) do
    context = context(state, state.members, actor)

    with true <- actor == state.members.host_id || {:error, :not_host},
         true <- state.lifecycle == :lobby || {:error, :game_in_progress},
         true <- is_nil(state.mode_vote) || {:error, :vote_in_progress},
         {:ok, game} <- game_for_start(module, context),
         {:ok, result} <- module.start(game, settings, context) do
      seats = Map.new(Members.ordered_ids(state.members), &{&1, game_seat(state, &1)})

      state = %{
        state
        | game_module: module,
          game_mode: mode,
          game_seats: seats,
          recording:
            state.saved_lobby &&
              %{saved_lobby: state.saved_lobby, mode: mode, started_at: context.now}
      }

      run_call(state, {:ok, result}, context.now)
    else
      {:error, reason} -> {:reply, {:error, reason}, state}
    end
  end

  defp run_call(state, {:error, reason}, _now), do: {:reply, {:error, reason}, state}
  defp run_call(state, :ignored, _now), do: {:reply, :ok, state}

  defp run_call(state, {:ok, result}, now) do
    state = accept(state, result, now) |> commit()
    {:reply, result.reply, state}
  end

  defp timeout_transition(state, timer_field, key) do
    state = cancel_slot(state, timer_field)
    context = context(state)

    state =
      case state.game_module.timeout(state.game, key, context) do
        {:ok, result} -> accept(state, result, context.now)
        _ -> state
      end

    {:noreply, commit(state)}
  end

  defp accept(state, result, now) do
    lifecycle =
      case result.status do
        :continue ->
          :playing

        {:finished, final_result} ->
          {:finished, final_result}
      end

    state =
      cond do
        match?({:finished, _}, lifecycle) and not match?({:finished, _}, state.lifecycle) ->
          record_game(state, elem(lifecycle, 1), now)

        # A finished game that plays on again (a rematch) is a new game to record.
        lifecycle == :playing and match?({:finished, _}, state.lifecycle) ->
          %{
            state
            | game_seats:
                Map.new(Members.ordered_ids(state.members), &{&1, game_seat(state, &1)}),
              recording:
                state.saved_lobby &&
                  %{saved_lobby: state.saved_lobby, mode: state.game_mode, started_at: now}
          }

        true ->
          state
      end

    %{state | game: result.state, lifecycle: lifecycle} |> apply_timers(result.timers, now)
  end

  # Saves a finished game in a saved lobby without holding up the room; a failed
  # write is logged by the task and only costs that game's record.
  defp record_game(%{recording: nil} = state, _result, _now), do: state

  defp record_game(state, result, now) do
    with %{completed?: true} = history <- state.game_module.history(result) do
      record =
        Map.merge(history, state.recording)
        |> Map.merge(%{finished_at: now, seats: state.game_seats})

      Task.Supervisor.start_child(Flamingo.TaskSupervisor, fn -> GameHistory.record(record) end)
    end

    %{state | recording: nil}
  end

  defp track_game_seat(%{lifecycle: :lobby} = state, _id), do: state

  defp track_game_seat(state, id),
    do: %{state | game_seats: Map.put(state.game_seats, id, game_seat(state, id))}

  defp game_seat(state, id) do
    seat = Members.fetch!(state.members, id)
    Map.take(seat, [:name, :user_id])
  end

  defp context(state, members \\ nil, actor \\ nil) do
    %{
      roster: Members.snapshot(members || state.members),
      actor_id: actor,
      now: DateTime.utc_now(),
      word_choices: &Flamingo.Words.random_choices/3,
      select_candidate: fn candidates -> Enum.random(candidates) end
    }
  end

  defp admit_member(%{lifecycle: :lobby} = state, _candidate), do: {:ok, state}

  defp admit_member(state, candidate) do
    context = context(state)

    with {:ok, result} <- state.game_module.admit_member(state.game, candidate, context) do
      {:ok, accept(state, result, context.now)}
    end
  end

  defp connection_transition(%{lifecycle: :lobby} = state, _id, _status), do: state

  defp connection_transition(state, id, status) do
    context = context(state)
    {:ok, result} = state.game_module.connection_changed(state.game, id, status, context)
    accept(state, result, context.now)
  end

  defp remove_member(state, id) do
    {:ok, members, seat} = Members.remove(state.members, id)

    Enum.each(state.connections, fn {_, c} ->
      if c.player_id == id, do: Process.demonitor(c.monitor_ref, [:flush])
    end)

    connections = Map.reject(state.connections, fn {_, c} -> c.player_id == id end)

    state = %{
      state
      | members: members,
        connections: connections,
        disconnect_timers: Map.delete(state.disconnect_timers, id),
        mode_vote:
          state.mode_vote &&
            %{state.mode_vote | ballots: Map.delete(state.mode_vote.ballots, id)}
    }

    state =
      if state.lifecycle == :lobby do
        state
      else
        context = context(state)

        {:ok, result} =
          state.game_module.remove_member(
            state.game,
            id,
            Map.take(seat, [:id, :name, :avatar]),
            context
          )

        accept(state, result, context.now)
      end

    if Members.ordered_ids(state.members) == [] do
      # Nobody is left to see the game, so the next arrival starts in a fresh lobby.
      state = state |> cancel_slot(:phase_timer) |> cancel_slot(:hint_timer)

      schedule_idle_shutdown(%{
        state
        | game: nil,
          game_module: nil,
          mode_vote: nil,
          lifecycle: :lobby,
          recording: nil,
          game_seats: %{}
      })
    else
      state
    end
  end

  defp schedule_idle_shutdown(state) do
    ref = make_ref()
    Process.send_after(self(), {:idle_shutdown, ref}, @idle_shutdown_ms)
    %{state | idle_timer: ref}
  end

  defp connect_pid(state, id, pid) do
    case Map.fetch(state.connections, pid) do
      {:ok, %{player_id: ^id}} ->
        {:ok, state, :unchanged}

      {:ok, _} ->
        {:error, :already_connected}

      :error ->
        handoff =
          Enum.find(state.connections, fn {_, connection} ->
            connection.player_id == id and Map.get(connection, :handoff, false)
          end)

        {state, transition} =
          case handoff do
            {previous_pid, connection} ->
              Process.demonitor(connection.monitor_ref, [:flush])
              {%{state | connections: Map.delete(state.connections, previous_pid)}, :unchanged}

            nil ->
              {:ok, members, transition} = Members.connection_added(state.members, id)
              {%{state | members: members}, transition}
          end

        {:ok,
         %{
           state
           | connections:
               Map.put(state.connections, pid, %{player_id: id, monitor_ref: Process.monitor(pid)}),
             disconnect_timers:
               if(transition == :became_online,
                 do: Map.delete(state.disconnect_timers, id),
                 else: state.disconnect_timers
               )
         }, transition}
    end
  end

  defp mark_disconnected(state, id) do
    generation = make_ref()
    Process.send_after(self(), {:remove_player, id, generation}, @disconnect_grace_ms)
    %{state | disconnect_timers: Map.put(state.disconnect_timers, id, generation)}
  end

  defp apply_timers(state, intents, now),
    do: Enum.reduce(intents, state, &apply_timer(&1, &2, now))

  defp apply_timer({:start_ticking, rate}, state, _now) do
    origin = System.monotonic_time(:millisecond)
    ticker = %{ref: make_ref(), rate: rate, origin: origin, timing: Timing.new(origin)}
    schedule_tick(%{state | ticker: ticker}, 1)
  end

  defp apply_timer(:cancel_phase_timeout, state, _now), do: cancel_slot(state, :phase_timer)
  defp apply_timer(:cancel_hint_timeout, state, _now), do: cancel_slot(state, :hint_timer)

  defp apply_timer({:schedule_phase_timeout, key, delay}, state, now),
    do: schedule(state, :phase_timer, :phase, key, delay, now)

  defp apply_timer({:schedule_hint_timeout, key, delay}, state, now),
    do: schedule(state, :hint_timer, :hint, key, delay, now)

  defp schedule(state, field, slot, key, delay, now) do
    state = cancel_slot(state, field)
    generation = make_ref()
    ref = Process.send_after(self(), {:game_timeout, slot, key, generation}, delay)
    state = Map.put(state, field, %{key: key, generation: generation, ref: ref})

    if slot == :phase,
      do: %{state | turn_start_time: now, turn_end_time: DateTime.add(now, delay, :millisecond)},
      else: state
  end

  defp tick_at(ticker, n), do: ticker.origin + div(n * 1000, ticker.rate)

  defp schedule_tick(%{ticker: ticker} = state, n) do
    Process.send_after(self(), {:tick, ticker.ref, n}, tick_at(ticker, n), abs: true)
    state
  end

  defp cancel_slot(state, field) do
    if timer = Map.get(state, field), do: Process.cancel_timer(timer.ref)
    state = Map.put(state, field, nil)

    if field == :phase_timer,
      do: %{state | turn_start_time: nil, turn_end_time: nil},
      else: state
  end

  defp player_id(state, pid) do
    case Map.get(state.connections, pid) do
      %{player_id: id} -> id
      nil -> nil
    end
  end

  defp snapshot_for(%{lifecycle: :lobby} = state, id) do
    state.members
    |> Members.snapshot()
    |> Map.merge(%{
      phase: :lobby,
      game_mode: state.game_mode,
      # The draft may hold custom words, which only the host may see.
      settings_draft:
        if(id == state.members.host_id,
          do: state.settings_draft,
          else: Map.delete(state.settings_draft, "custom_words")
        ),
      arena_map: state.settings_draft["map"],
      saved_lobby: state.saved_lobby,
      mode_vote: mode_vote_view(state.mode_vote, id),
      viewer_id: id,
      turn_start_time: nil,
      turn_end_time: nil
    })
  end

  defp snapshot_for(state, id),
    do:
      state.game_module.view(state.game, id, Members.snapshot(state.members))
      |> Map.merge(%{
        game_mode: state.game_mode,
        turn_start_time: state.turn_start_time,
        turn_end_time: state.turn_end_time
      })

  defp mode_vote_view(nil, _id), do: nil

  defp mode_vote_view(vote, id),
    do: %{
      ends_at: vote.ends_at,
      voters: Enum.group_by(vote.ballots, &elem(&1, 1), &elem(&1, 0)),
      ballot: vote.ballots[id]
    }

  defp vote_winner(ballots, current) when ballots == %{}, do: current

  defp vote_winner(ballots, _current) do
    {_count, tied} =
      ballots
      |> Map.values()
      |> Enum.frequencies()
      |> Enum.group_by(fn {_mode, count} -> count end, fn {mode, _count} -> mode end)
      |> Enum.max_by(fn {count, _modes} -> count end)

    Enum.random(tied)
  end

  defp game_for_start(module, context) do
    context.roster.player_order
    |> Enum.reduce_while({:ok, module.new()}, fn id, {:ok, game} ->
      player = context.roster.players[id]

      case module.admit_member(game, player, context) do
        {:ok, result} -> {:cont, {:ok, result.state}}
        {:error, reason} -> {:halt, {:error, reason}}
      end
    end)
  end

  defp commit(state, excluded \\ nil) do
    state.connections
    |> Enum.group_by(fn {_, c} -> c.player_id end)
    |> Enum.each(fn {id, cs} ->
      snap = snapshot_for(state, id)
      Enum.each(cs, fn {pid, _} -> if pid != excluded, do: send(pid, {:room_snapshot, snap}) end)
    end)

    broadcast_presence(state)
  end

  # Lets screens outside the room, like the home page, show who is in a saved lobby.
  defp broadcast_presence(%{saved_lobby: nil} = state), do: state

  defp broadcast_presence(state) do
    case presence_summary(state) do
      summary when summary == state.presence ->
        state

      summary ->
        Phoenix.PubSub.broadcast(
          Flamingo.PubSub,
          "saved_lobby_presence:" <> state.saved_lobby,
          {:saved_lobby_presence, state.saved_lobby, summary}
        )

        %{state | presence: summary}
    end
  end

  defp presence_summary(state) do
    %{players: players, player_order: order} = Members.snapshot(state.members)

    online =
      for id <- order, %{connected: true} = player <- [players[id]] do
        Map.take(player, [:name, :avatar])
      end

    %{playing?: state.lifecycle != :lobby, players: online}
  end

  defp random(n), do: :crypto.strong_rand_bytes(n) |> Base.url_encode64(padding: false)
end
