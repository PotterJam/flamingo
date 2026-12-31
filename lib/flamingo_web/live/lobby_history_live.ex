defmodule FlamingoWeb.LobbyHistoryLive do
  use FlamingoWeb, :live_view

  import FlamingoWeb.GameHistoryComponents

  alias Flamingo.{GameHistory, SavedLobbies}

  @page_size 20

  def mount(%{"saved_lobby_name" => name}, _session, socket) do
    case SavedLobbies.get_saved_lobby_by_name(name) do
      nil ->
        {:ok,
         socket
         |> put_flash(:error, "That saved lobby doesn't exist.")
         |> push_navigate(to: ~p"/")}

      saved_lobby ->
        {:ok,
         socket
         |> assign(
           saved_lobby: saved_lobby,
           mode_filter: nil,
           filtered_count: 0,
           games_loaded: 0
         )
         |> stream(:games, [])}
    end
  end

  def handle_params(params, _uri, socket) do
    mode_filter = parse_mode_filter(params["mode"])
    lobby_id = socket.assigns.saved_lobby.id
    games = GameHistory.list_games(lobby_id, mode: mode_filter, limit: @page_size)
    filtered_count = GameHistory.count_games(lobby_id, mode: mode_filter)

    {:noreply,
     socket
     |> assign(
       mode_filter: mode_filter,
       filtered_count: filtered_count,
       games_loaded: length(games)
     )
     |> stream(:games, games, reset: true)}
  end

  def handle_event("load_more", _params, socket) do
    %{saved_lobby: lobby, mode_filter: mode_filter, games_loaded: offset} = socket.assigns
    more = GameHistory.list_games(lobby.id, mode: mode_filter, limit: @page_size, offset: offset)

    {:noreply,
     socket
     |> assign(:games_loaded, offset + length(more))
     |> stream(:games, more)}
  end

  defp filter_class(active?) do
    [
      "rounded-base px-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
      if(active?, do: "bg-primary", else: "hover:bg-pink-100")
    ]
  end

  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} current_scope={@current_scope} show_sound_controls={false}>
      <div class="scribble-game history relative">
        <div class="history-trail">
          <.breadcrumb id="history-breadcrumb">
            <:item navigate={~p"/"}>
              <span class="flex items-center gap-1.5">
                <.icon name={:house} class="size-4" /> Home
              </span>
            </:item>
            <:item navigate={~p"/saved-lobby/#{@saved_lobby.name}"}>{@saved_lobby.name}</:item>
            <:item>Game history</:item>
          </.breadcrumb>
        </div>

        <section id="history-games-card" class="history-board">
          <header>
            <h1 id="history-heading">Game history</h1>
            <nav id="history-mode-filters" aria-label="Filter by game mode">
              <.link
                id="filter-mode-all"
                patch={~p"/saved-lobby/#{@saved_lobby.name}/history"}
                aria-current={if is_nil(@mode_filter), do: "page"}
                class={filter_class(is_nil(@mode_filter))}
              >
                All
              </.link>
              <.link
                :for={mode <- history_modes()}
                id={"filter-mode-#{mode.id()}"}
                patch={~p"/saved-lobby/#{@saved_lobby.name}/history?#{%{mode: mode.id()}}"}
                aria-current={if @mode_filter == mode.id(), do: "page"}
                class={filter_class(@mode_filter == mode.id())}
              >
                {mode.title()}
              </.link>
            </nav>
          </header>

          <div id="history-games-list" phx-update="stream" class="p-3">
            <div
              id="history-games-empty"
              class="hidden px-3 py-10 text-center text-xl font-semibold only:block"
            >
              {if @mode_filter,
                do:
                  "No #{FlamingoWeb.GameModes.get(@mode_filter).title()} games recorded in this lobby yet.",
                else: "No finished games recorded in this lobby yet."}
            </div>
            <div :for={{dom_id, game} <- @streams.games} id={dom_id}>
              <.game_summary_row
                game={game}
                lobby_name={@saved_lobby.name}
                id={"history-game-#{game.id}"}
                back={if @mode_filter, do: %{mode: @mode_filter}, else: %{}}
              />
            </div>
          </div>

          <div :if={@games_loaded < @filtered_count} class="border-t-2 border-border">
            <.button
              id="history-load-more"
              type="button"
              variant="ghost"
              phx-click="load_more"
              class="w-full rounded-none! border-0! py-3!"
            >
              Load more ({@filtered_count - @games_loaded} remaining)
            </.button>
          </div>
        </section>
        <Layouts.sound_volume class="game-sound" slider_class="w-24" />
        <Layouts.account_menu current_scope={@current_scope} />
      </div>
    </Layouts.app>
    """
  end
end
