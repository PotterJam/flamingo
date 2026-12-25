defmodule FlamingoWeb.LobbyLive do
  use FlamingoWeb, :live_view

  alias Flamingo.{Rooms, SavedLobbies}
  alias FlamingoWeb.{GameModes, RoomRoute}

  def mount(%{"room_id" => room_id}, _session, socket) do
    {:ok,
     assign(socket,
       room_id: room_id,
       resume_token: nil,
       player_id: nil,
       players: %{},
       player_order: [],
       host_id: nil,
       mode: GameModes.default(),
       mode_vote: nil,
       arena_map: nil,
       settings_form: to_form(%{}, as: :settings),
       saved_lobby: nil,
       saved_lobby_form: nil,
       lobby_music: nil
     )}
  end

  def handle_params(%{"resume_token" => token}, _uri, socket) do
    socket = assign(socket, :resume_token, token)

    if connected?(socket) do
      case Rooms.connect(socket.assigns.room_id, token) do
        {:ok, snapshot} -> {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}
        {:error, _reason} -> {:noreply, push_navigate(socket, to: ~p"/")}
      end
    else
      {:noreply, socket}
    end
  end

  def handle_params(_params, _uri, socket),
    do: {:noreply, push_navigate(socket, to: ~p"/")}

  def render(assigns) do
    host? = assigns.player_id != nil and assigns.player_id == assigns.host_id

    assigns =
      assign(assigns,
        host?: host?,
        connected_count: Enum.count(assigns.players, fn {_, player} -> player.connected end),
        handover_ids:
          for(
            id <- assigns.player_order,
            host? and id != assigns.player_id and assigns.players[id].connected,
            do: id
          ),
        picked: if(assigns.mode_vote, do: assigns.mode_vote.ballot, else: assigns.mode.id())
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      background={["grid-background transition-colors duration-300", @mode.theme().lobby]}
      changelog
    >
      <link :for={href <- @mode.prefetch(@settings_form.params)} rel="prefetch" href={href} />
      <GameModes.Arena.preload :if={@mode == GameModes.Arena} map={@arena_map} />
      <div class="flex h-screen w-full items-center justify-center px-4 py-8">
        <div class="flex h-full w-full max-w-3xl flex-col items-center justify-center gap-4">
          <.mode_picker
            :if={@host? and !@mode_vote}
            mode={@mode}
            mode_vote={@mode_vote}
            picked={@picked}
          />
          <.card class="flex h-[65%] w-full flex-row gap-0 bg-white p-0">
            <div class="flex flex-1 flex-col gap-4 border-r-2 border-border p-4">
              <h2 class="text-xl font-bold">Players</h2>
              <ul class="space-y-2">
                <li
                  :for={pid <- @player_order}
                  id={"lobby-player-row-#{pid}"}
                  class="group/player relative flex min-w-0 items-center gap-2"
                >
                  <.flamingo_avatar
                    avatar={Map.get(@players[pid], :avatar, %{})}
                    class="h-12 w-12 shrink-0"
                    label={"#{@players[pid].name}'s avatar"}
                  />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate">{@players[pid].name}</span>
                    <span :if={pid == @host_id} class="block text-xs text-gray-600">Host</span>
                  </span>
                  <.button
                    :if={pid in @handover_ids}
                    id={"make-host-#{pid}"}
                    variant="ghost"
                    size="sm"
                    rounded
                    class="absolute top-1/2 right-0 inline-flex size-7 -translate-y-1/2 items-center justify-center bg-white p-0! opacity-0 group-hover/player:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                    phx-click="make_host"
                    phx-value-id={pid}
                    aria-label={"Make #{@players[pid].name} host"}
                    title="Make host"
                  >
                    <.icon name={:crown} class="size-4" />
                  </.button>
                </li>
              </ul>
            </div>
            <%= cond do %>
              <% @mode_vote -> %>
                <div
                  id="mode-vote-panel"
                  class="flex flex-[3] flex-col items-center justify-center gap-4 overflow-y-auto p-4"
                >
                  <.mode_picker mode={@mode} mode_vote={@mode_vote} picked={@picked} />
                </div>
              <% @host? -> %>
                <div class="flex h-full min-h-0 w-full flex-[3] flex-col overflow-hidden">
                  <.form
                    for={@settings_form}
                    phx-change="update_settings"
                    phx-submit="start_game"
                    class="min-h-0 flex-1 overflow-y-auto p-4"
                    id="settings-form"
                  >
                    {@mode.settings(%{form: @settings_form})}
                  </.form>
                  <div class="flex w-full shrink-0 flex-col gap-4 border-t-2 border-border p-4">
                    <div :if={@saved_lobby} id="saved-lobby-share">
                      <label class="text-sm">Saved lobby</label>
                      <div class="flex flex-row items-center justify-between gap-2">
                        <p id="saved-lobby-name" class="min-w-0 truncate font-bold">{@saved_lobby}</p>
                        <.button
                          variant="outline"
                          class="shrink-0 text-xs"
                          on_confirm_click={
                            JS.dispatch("phx:copy",
                              detail: %{text: url(~p"/saved-lobby/#{@saved_lobby}")}
                            )
                          }
                          id="copy-link-button"
                        >
                          Copy link
                        </.button>
                      </div>
                    </div>
                    <.form
                      :if={!@saved_lobby && @saved_lobby_form}
                      for={@saved_lobby_form}
                      id="save-lobby-form"
                      phx-change="validate_saved_lobby"
                      phx-submit="save_lobby"
                    >
                      <label for="saved-lobby-name-input" class="text-sm">Lobby name</label>
                      <div class="mt-1 flex flex-row flex-wrap items-start gap-x-1 gap-y-2">
                        <div class="min-w-0 flex-[1_1_10rem] [&>.fieldset]:py-0">
                          <.input
                            field={@saved_lobby_form[:name]}
                            id="saved-lobby-name-input"
                            placeholder="thursday-crew"
                            maxlength="30"
                            autocomplete="off"
                            phx-debounce="200"
                            phx-mounted={JS.focus()}
                          />
                        </div>
                        <div class="ml-auto flex flex-wrap justify-end gap-1">
                          <.button
                            type="button"
                            variant="ghost"
                            class="h-10 text-xs"
                            phx-click="cancel_saving_lobby"
                            id="cancel-save-lobby-button"
                          >
                            Cancel
                          </.button>
                          <.button
                            type="submit"
                            variant="outline"
                            class="h-10 text-xs"
                            disabled={!@saved_lobby_form.source.valid?}
                            id="confirm-save-lobby-button"
                          >
                            Save
                          </.button>
                        </div>
                      </div>
                    </.form>
                    <div :if={!@saved_lobby && !@saved_lobby_form} id="room-share">
                      <label class="text-sm">Room name</label>
                      <div class="flex flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <p class="font-bold">{@room_id}</p>
                        <div class="ml-auto flex flex-wrap justify-end gap-1 whitespace-nowrap">
                          <.button
                            :if={@current_scope}
                            variant="ghost"
                            class="inline-flex items-center gap-1 text-xs"
                            phx-click="start_saving_lobby"
                            id="save-lobby-button"
                          >
                            <.icon name={:bookmark} class="size-3.5" /> Save lobby
                          </.button>
                          <.button
                            variant="ghost"
                            class="text-xs"
                            on_confirm_click={JS.dispatch("phx:copy", detail: %{text: @room_id})}
                            id="copy-name-button"
                          >
                            Copy name
                          </.button>
                          <.button
                            variant="outline"
                            class="text-xs"
                            on_confirm_click={
                              JS.dispatch("phx:copy", detail: %{text: url(~p"/join/#{@room_id}")})
                            }
                            id="copy-link-button"
                          >
                            Copy link
                          </.button>
                        </div>
                      </div>
                    </div>
                    <.button
                      variant="default"
                      type="submit"
                      form="settings-form"
                      disabled={@connected_count < @mode.min_players()}
                      id="start-game-button"
                    >
                      Start Game
                    </.button>
                  </div>
                </div>
              <% true -> %>
                <div class="my-auto flex-[3] text-center">
                  The host is configuring the game
                </div>
            <% end %>
          </.card>
        </div>
      </div>
      <.clipboard_handler />
    </Layouts.app>
    """
  end

  attr :mode, :atom, required: true
  attr :mode_vote, :map, required: true
  attr :picked, :atom, required: true

  defp mode_picker(assigns) do
    ~H"""
    <fieldset class="flex w-full max-w-2xl flex-wrap justify-center gap-2">
      <legend class="sr-only">Game mode</legend>
      <div
        :if={@mode_vote}
        id="mode-vote-timer"
        class="flex basis-full items-center justify-center gap-1 text-sm font-bold"
      >
        <.icon name={:timer} class="size-4" />
        <span class="sr-only">Vote ends in</span>
        <span
          id="mode-vote-countdown"
          phx-hook="CountdownTimer"
          phx-update="ignore"
          data-end-time={DateTime.to_iso8601(@mode_vote.ends_at)}
          class="tabular-nums"
        >
        </span>
      </div>
      <div id="game-mode-selector" class="contents" role="radiogroup">
        <.button
          :for={mode <- GameModes.all()}
          type="button"
          id={"game-mode-#{mode.id()}"}
          variant="raised"
          size="sm"
          rounded
          phx-click={if(@mode_vote, do: "vote_mode", else: "select_game_mode")}
          phx-value-mode={mode.id()}
          role="radio"
          aria-checked={to_string(mode.id() == @picked)}
          class={[
            "relative min-w-24 font-bold whitespace-nowrap",
            if(mode.id() == @picked,
              do: mode.theme().selected,
              else: ["bg-gray-200", mode.theme().hover]
            )
          ]}
        >
          {mode.title()}
          <span
            :if={@mode_vote[:tally][mode.id()]}
            id={"game-mode-votes-#{mode.id()}"}
            class="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full border-2 border-border bg-white text-xs"
          >
            {@mode_vote.tally[mode.id()]}
          </span>
        </.button>
      </div>
      <.button
        :if={!@mode_vote}
        type="button"
        id="start-mode-vote"
        variant="neutral"
        size="sm"
        rounded
        phx-click="start_mode_vote"
        class="inline-flex min-w-24 items-center justify-center gap-1 font-bold whitespace-nowrap"
      >
        <.icon name={:vote} class="size-4" /> Start vote
      </.button>
    </fieldset>
    <p
      id="game-mode-description"
      class="min-h-6 max-w-lg px-3 text-center text-xs text-gray-700"
      aria-live="polite"
    >
      {if(@mode_vote,
        do: "Vote for the next game. Ties are picked at random.",
        else: @mode.description()
      )}
    </p>
    """
  end

  def handle_event("select_game_mode", %{"mode" => value}, socket) do
    case GameModes.from_param(value) do
      nil -> {:noreply, socket}
      mode -> {:noreply, socket |> assign(:mode, mode) |> sync_lobby()}
    end
  end

  def handle_event("make_host", %{"id" => id}, socket) do
    Rooms.make_host(socket.assigns.room_id, id)
    {:noreply, socket}
  end

  def handle_event("start_mode_vote", _params, socket) do
    Rooms.start_mode_vote(socket.assigns.room_id)
    {:noreply, socket}
  end

  def handle_event("vote_mode", %{"mode" => value}, socket) do
    if mode = GameModes.from_param(value), do: Rooms.vote_mode(socket.assigns.room_id, mode.id())
    {:noreply, socket}
  end

  def handle_event("update_settings", %{"settings" => params}, socket),
    do: {:noreply, socket |> put_draft(params) |> sync_lobby()}

  def handle_event("start_saving_lobby", _params, socket),
    do: {:noreply, assign(socket, :saved_lobby_form, to_form(SavedLobbies.change_saved_lobby()))}

  def handle_event("cancel_saving_lobby", _params, socket),
    do: {:noreply, assign(socket, :saved_lobby_form, nil)}

  def handle_event("validate_saved_lobby", %{"saved_lobby" => params}, socket) do
    changeset = SavedLobbies.change_saved_lobby(params) |> Map.put(:action, :validate)
    {:noreply, assign(socket, :saved_lobby_form, to_form(changeset))}
  end

  def handle_event("save_lobby", %{"saved_lobby" => params}, socket) do
    with %{} = scope <- socket.assigns.current_scope,
         {:ok, saved_lobby} <- SavedLobbies.save_room(scope, socket.assigns.room_id, params) do
      {:noreply,
       socket
       |> assign(saved_lobby: saved_lobby.name, saved_lobby_form: nil)
       |> put_flash(:success, "Lobby saved. Its link will always bring everyone back here.")}
    else
      nil ->
        {:noreply, socket}

      {:error, %Ecto.Changeset{} = changeset} ->
        {:noreply, assign(socket, :saved_lobby_form, to_form(changeset))}

      {:error, reason} ->
        {:noreply,
         socket
         |> assign(:saved_lobby_form, nil)
         |> put_flash(:error, save_lobby_error(reason))}
    end
  end

  def handle_event("start_game", params, socket) do
    socket = socket |> put_draft(Map.get(params, "settings", %{})) |> sync_lobby()
    %{mode: mode, room_id: room_id, settings_form: form} = socket.assigns

    with {:ok, settings} <- mode.parse_settings(form.params),
         :ok <- Rooms.start_game(room_id, mode.id(), mode.engine(), settings) do
      {:noreply, socket}
    else
      {:error, errors} when is_list(errors) ->
        {:noreply,
         assign(socket, :settings_form, to_form(form.params, as: :settings, errors: errors))}

      {:error, {:arena_capacity, limit}} ->
        {:noreply, put_flash(socket, :error, "This Arena map fits up to #{limit} players.")}

      {:error, {:horse_capacity, limit}} ->
        {:noreply, put_flash(socket, :error, "Horse fits up to #{limit} players.")}

      {:error, reason} ->
        {:noreply, put_flash(socket, :error, "Cannot start game: #{reason}")}
    end
  end

  # The draft keeps fields the current mode doesn't show, so they carry over
  # when the host switches to a mode that does.
  defp put_draft(socket, params) do
    params = Map.merge(socket.assigns.settings_form.params, params)
    assign(socket, :settings_form, to_form(params, as: :settings))
  end

  # The room remembers the host's choice for other viewers and the next lobby.
  defp sync_lobby(socket) do
    %{room_id: room_id, mode: mode, settings_form: form} = socket.assigns
    Rooms.update_lobby(room_id, mode.id(), form.params)
    socket |> assign(:arena_map, form.params["map"]) |> sync_music(false)
  end

  defp sync_music(socket, initial?) do
    track = socket.assigns.mode.lobby_music()

    if initial? or track != socket.assigns.lobby_music do
      socket
      |> assign(:lobby_music, track)
      |> push_event("sync_round_audio", %{music: !!track, track: track, countdown_end: nil})
    else
      socket
    end
  end

  defp save_lobby_error(:not_host), do: "Only the host can save this lobby."
  defp save_lobby_error(:already_saved), do: "This lobby is already saved."
  defp save_lobby_error(_reason), do: "Couldn't save this lobby. Try again."

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}

  defp apply_snapshot(socket, snapshot) do
    initial? = is_nil(socket.assigns.player_id)
    old_count = map_size(socket.assigns.players)
    closed_vote = if is_nil(snapshot.mode_vote), do: socket.assigns.mode_vote

    if snapshot.saved_lobby && snapshot.saved_lobby != socket.assigns.saved_lobby &&
         socket.assigns.current_scope do
      SavedLobbies.record_member(socket.assigns.current_scope, snapshot.saved_lobby)
    end

    # Load the room's draft when this viewer first becomes the host; later
    # snapshots would overwrite what they are typing.
    socket =
      if snapshot.viewer_id == snapshot.host_id and
           (initial? or socket.assigns.host_id != snapshot.host_id),
         do: assign(socket, :settings_form, to_form(snapshot.settings_draft, as: :settings)),
         else: socket

    socket =
      assign(socket,
        player_id: snapshot.viewer_id,
        players: snapshot.players,
        player_order: snapshot.player_order,
        host_id: snapshot.host_id,
        mode: GameModes.get(snapshot.game_mode),
        arena_map: snapshot.arena_map,
        mode_vote: snapshot.mode_vote,
        saved_lobby: snapshot.saved_lobby
      )

    socket =
      cond do
        is_nil(closed_vote) ->
          socket

        closed_vote.tally == %{} ->
          put_flash(socket, :success, "No votes. Staying on #{socket.assigns.mode.title()}.")

        true ->
          put_flash(socket, :success, "#{socket.assigns.mode.title()} won the vote.")
      end

    socket = sync_music(socket, initial?)

    if initial? or map_size(snapshot.players) > old_count,
      do: push_event(socket, "play_sound", %{sound: "join"}),
      else: socket
  end
end
