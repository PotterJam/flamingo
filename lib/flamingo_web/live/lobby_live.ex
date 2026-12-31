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
          )
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      background={["grid-background transition-colors duration-300", @mode.theme().lobby]}
      show_logo={false}
      show_sound_controls={false}
    >
      <div class="scribble-game lobby">
        <.link navigate={~p"/"} aria-label="Flamingo home" class="lobby-logo"><.logo /></.link>
        <div class="game-board board">
          <header class="lobby-head">
            <.form
              :if={!@saved_lobby && @saved_lobby_form}
              for={@saved_lobby_form}
              id="save-lobby-form"
              phx-change="validate_saved_lobby"
              phx-submit="save_lobby"
              class="lobby-room"
            >
              <label for="saved-lobby-name-input" class="sr-only">Lobby name</label>
              <div class="min-w-0 flex-1">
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
              <.button
                type="button"
                variant="ghost"
                phx-click="cancel_saving_lobby"
                id="cancel-save-lobby-button"
              >
                Cancel
              </.button>
              <.button
                type="submit"
                variant="outline"
                disabled={!@saved_lobby_form.source.valid?}
                id="confirm-save-lobby-button"
              >
                Save
              </.button>
            </.form>
            <div :if={@saved_lobby} id="saved-lobby-share" class="lobby-room">
              <h1 id="saved-lobby-name" class="board-title" title={@saved_lobby}>{@saved_lobby}</h1>
              <.button
                variant="outline"
                on_confirm_click={
                  JS.dispatch("phx:copy", detail: %{text: url(~p"/saved-lobby/#{@saved_lobby}")})
                }
                id="copy-link-button"
              >
                Copy link
              </.button>
            </div>
            <div :if={!@saved_lobby && !@saved_lobby_form} id="room-share" class="lobby-room">
              <h1 class="board-title" title={@room_id}>{@room_id}</h1>
              <.button
                :if={@host? && @current_scope}
                variant="ghost"
                phx-click="start_saving_lobby"
                id="save-lobby-button"
              >
                <.icon name={:bookmark} class="size-4" /> Save lobby
              </.button>
              <.button
                variant="ghost"
                on_confirm_click={JS.dispatch("phx:copy", detail: %{text: @room_id})}
                id="copy-name-button"
              >
                Copy name
              </.button>
              <.button
                variant="outline"
                on_confirm_click={
                  JS.dispatch("phx:copy", detail: %{text: url(~p"/join/#{@room_id}")})
                }
                id="copy-link-button"
              >
                Copy link
              </.button>
            </div>
          </header>

          <aside class="game-players" aria-label="Players">
            <div class="game-players-scroll">
              <ul>
                <li
                  :for={pid <- @player_order}
                  id={"lobby-player-row-#{pid}"}
                  class={["game-row", !@players[pid].connected && "opacity-40"]}
                >
                  <.photo player={@players[pid]} />
                  <span class="min-w-0 flex-1 truncate" title={@players[pid].name}>
                    {@players[pid].name}
                  </span>
                  <span :if={pid == @host_id} class="lobby-host">
                    <.icon name={:crown} class="size-4" /> Host
                  </span>
                  <.button
                    :if={pid in @handover_ids}
                    id={"make-host-#{pid}"}
                    variant="ghost"
                    class="lobby-handover p-0!"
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
          </aside>

          <section :if={@player_id} class="lobby-stage">
            <%= cond do %>
              <% @mode_vote -> %>
                <.mode_vote_panel mode_vote={@mode_vote} players={@players} />
              <% @host? -> %>
                <header class="lobby-modes">
                  <h2>Game mode</h2>
                  <.button
                    type="button"
                    id="start-mode-vote"
                    variant="ghost"
                    phx-click="start_mode_vote"
                  >
                    <.icon name={:vote} class="size-5" /> Start vote
                  </.button>
                </header>
                <div
                  id="game-mode-selector"
                  class="mode-hand"
                  role="radiogroup"
                  aria-label="Game mode"
                >
                  <button
                    :for={mode <- GameModes.all()}
                    type="button"
                    id={"game-mode-#{mode.id()}"}
                    phx-click="select_game_mode"
                    phx-value-mode={mode.id()}
                    role="radio"
                    aria-checked={to_string(mode == @mode)}
                    class={["mode-card", mode.theme().selected]}
                  >
                    <img src={mode.art()} alt="" />
                    <strong>{mode.title()}</strong>
                    <span :if={mode == @mode} id="game-mode-description">{mode.description()}</span>
                  </button>
                </div>
                <.form
                  for={@settings_form}
                  phx-change="update_settings"
                  phx-submit="start_game"
                  class="lobby-settings"
                  id="settings-form"
                >
                  <div class="settings-columns">{@mode.settings(%{form: @settings_form})}</div>
                </.form>
                <footer class="lobby-bar">
                  <.button
                    type="submit"
                    form="settings-form"
                    disabled={@connected_count < @mode.min_players()}
                    id="start-game-button"
                  >
                    Start game <.icon name={:arrow_right} class="size-5" />
                  </.button>
                </footer>
              <% true -> %>
                <div class={["mode-banner", @mode.theme().selected]}>
                  <div>
                    <h2>{@mode.title()}</h2>
                    <p id="game-mode-description" aria-live="polite">{@mode.description()}</p>
                  </div>
                  <img src={@mode.art()} alt="" />
                </div>
                <div id="mode-guide" class="lobby-guide">
                  <h3>How to play</h3>
                  <p>{@mode.guide()}</p>
                  <dl id="lobby-facts">
                    <div :for={{label, value} <- @mode.facts(@settings_form.params)}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  </dl>
                </div>
                <footer :if={@host_id} class="lobby-bar">
                  Waiting for {@players[@host_id].name} to start
                </footer>
            <% end %>
          </section>
        </div>
        <Layouts.sound_volume class="game-sound" slider_class="w-24" />
      </div>
      <.clipboard_handler />
      <link :for={href <- @mode.prefetch(@settings_form.params)} rel="prefetch" href={href} />
      <GameModes.Arena.preload :if={@mode == GameModes.Arena} map={@arena_map} />
    </Layouts.app>
    """
  end

  attr :mode_vote, :map, required: true
  attr :players, :map, required: true

  defp mode_vote_panel(assigns) do
    ~H"""
    <div id="mode-vote-panel" class="mode-vote">
      <header>
        <div>
          <h2>Vote for a game</h2>
          <p>Ties are picked at random.</p>
        </div>
        <span class="sr-only">Vote ends in</span>
        <.starburst_timer
          position_class="game-timer"
          size_class="size-20"
          text_class="text-2xl"
          fill="#fef08a"
          stroke="#252438"
          stroke_width="7"
          timer_id="mode-vote-countdown"
          end_time={DateTime.to_iso8601(@mode_vote.ends_at)}
        />
      </header>
      <div id="game-mode-selector" class="vote-grid" role="radiogroup" aria-label="Game mode">
        <button
          :for={mode <- GameModes.all()}
          type="button"
          id={"game-mode-#{mode.id()}"}
          phx-click="vote_mode"
          phx-value-mode={mode.id()}
          role="radio"
          aria-checked={to_string(mode.id() == @mode_vote.ballot)}
          class={["mode-card", mode.theme().selected]}
        >
          <img src={mode.art()} alt="" />
          <strong>{mode.title()}</strong>
          <span class="vote-faces">
            <span :if={voters = @mode_vote.voters[mode.id()]} id={"game-mode-votes-#{mode.id()}"}>
              <span class="sr-only">Votes: {length(voters)}</span>
              <span :for={id <- voters} class="vote-face">
                <.photo player={@players[id]} class="photo-small" />
              </span>
            </span>
          </span>
        </button>
      </div>
    </div>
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
      if initial? or snapshot.viewer_id != snapshot.host_id or
           socket.assigns.host_id != snapshot.host_id,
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
        saved_lobby_form:
          if(snapshot.viewer_id == snapshot.host_id, do: socket.assigns.saved_lobby_form),
        saved_lobby: snapshot.saved_lobby
      )

    socket =
      cond do
        is_nil(closed_vote) ->
          socket

        closed_vote.voters == %{} ->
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
