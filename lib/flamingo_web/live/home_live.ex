defmodule FlamingoWeb.HomeLive do
  use FlamingoWeb, :live_view

  import FlamingoWeb.GameHistoryComponents

  alias Flamingo.{Accounts, Avatar, GameHistory, Rooms, SavedLobbies}

  def mount(%{"saved_lobby_name" => name} = params, session, socket) do
    case SavedLobbies.get_saved_lobby_by_name(name) do
      nil ->
        {:ok,
         socket
         |> put_flash(:error, "That saved lobby doesn't exist.")
         |> push_navigate(to: ~p"/")}

      saved_lobby ->
        {:ok, socket} = mount(Map.delete(params, "saved_lobby_name"), session, socket)

        {:ok,
         assign(socket,
           saved_lobby: saved_lobby,
           standings: GameHistory.standings(saved_lobby.id),
           recent_games: GameHistory.list_games(saved_lobby.id, limit: 3),
           total_games: GameHistory.count_games(saved_lobby.id)
         )}
    end
  end

  def mount(params, _session, socket) do
    room_code = Map.get(params, "room_code", "")
    scope = socket.assigns.current_scope
    saved_avatar = scope && scope.user.avatar
    my_saved_lobbies = if scope, do: SavedLobbies.list_saved_lobbies_for_user(scope), else: []

    {:ok,
     assign(socket,
       name: (scope && scope.user.player_name) || "",
       room_code: room_code,
       saved_lobby: nil,
       standings: [],
       recent_games: [],
       total_games: 0,
       my_saved_lobbies: my_saved_lobbies,
       lobby_presence: if(connected?(socket), do: watch_presence(my_saved_lobbies), else: %{}),
       avatar: saved_avatar || Avatar.random(),
       error: nil
     )}
  end

  def render(assigns) do
    ~H"""
    <Layouts.app
      flash={@flash}
      current_scope={@current_scope}
      show_logo={not is_nil(@saved_lobby)}
      background="grid-background home-menu relative flow-root"
      show_sound_controls={false}
    >
      <.form
        for={%{}}
        as={:lobby}
        phx-submit="submit_lobby"
        id="lobby-form"
        class="grid min-h-dvh grid-cols-[minmax(0,1fr)] lg:h-dvh lg:min-h-160 lg:grid-cols-[min(50%,40rem)_minmax(0,1fr)]"
      >
        <button
          type="submit"
          name="lobby[action]"
          value="auto"
          class="sr-only"
          aria-hidden="true"
          tabindex="-1"
        >
          Submit
        </button>

        <section
          id="avatar-customizer"
          phx-hook="AvatarCustomizer"
          phx-update="ignore"
          data-account-id={@current_scope && @current_scope.user.id}
          data-saved-avatar={to_string(!!(@current_scope && @current_scope.user.avatar))}
          aria-label="Your avatar"
          class="relative isolate flex flex-col items-center justify-center gap-8 overflow-hidden border-b-2 border-border bg-pink-200 px-3 pt-24 pb-10 lg:border-r-2 lg:border-b-0 lg:py-10"
        >
          <div
            aria-hidden="true"
            class="absolute inset-0 -z-10 bg-[url(/images/home/doodles.png)] bg-[length:560px] opacity-25"
          >
          </div>
          <input
            :for={part <- Avatar.parts()}
            type="hidden"
            id={"avatar-#{part}-input"}
            name={"lobby[#{part}]"}
            value={@avatar[part]}
          />
          <input
            :for={part <- Avatar.parts()}
            type="hidden"
            id={"avatar-#{part}-color-input"}
            name={"lobby[#{part}_color]"}
            value={@avatar["#{part}_color"]}
          />
          <input
            :for={part <- Avatar.parts()}
            type="hidden"
            id={"avatar-#{part}-drawing-input"}
            name={"lobby[#{part}_drawing]"}
            value={@avatar["#{part}_drawing"]}
          />

          <div class="grid grid-cols-[auto_auto_auto] grid-rows-4 items-center gap-x-3 sm:gap-x-6">
            <%!-- The hook treats the first SVG in this section as the live avatar, so the card
                 comes first in the markup and the grid places the controls around it. --%>
            <div class="polaroid col-start-2 row-span-4 row-start-1">
              <div class="snapshot">
                <.flamingo_avatar avatar={@avatar} label="Your customized creature" />
              </div>
            </div>

            <template
              :for={{_animal, index} <- Avatar.animals()}
              data-avatar-template={index}
            >
              <.flamingo_avatar avatar={
                Map.merge(@avatar, %{
                  "head" => index,
                  "body" => index,
                  "legs" => index,
                  "feet" => index
                })
              } />
            </template>

            <div id="avatar-selector-rows" class="contents">
              <div
                :for={
                  {part, row} <-
                    Enum.zip(Avatar.parts(), ~w(row-start-1 row-start-2 row-start-3 row-start-4))
                }
                class="contents"
              >
                <div class={["col-start-1 flex items-center gap-1.5 justify-self-end sm:gap-2", row]}>
                  <div class="relative flex shrink-0">
                    <button
                      type="button"
                      phx-click={JS.show(to: "#avatar-#{part}-color-picker", display: "grid")}
                      id={"avatar-#{part}-color-button"}
                      aria-label={"Choose #{part} colour"}
                      class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-12 transition-transform hover:scale-105 hover:bg-pink-50 active:scale-95"
                    >
                      <span
                        class="size-6 rounded-full border-2 border-border sm:size-7"
                        style={"background-color: #{Avatar.color(@avatar["#{part}_color"])}"}
                      >
                      </span>
                    </button>

                    <div
                      id={"avatar-#{part}-color-picker"}
                      role="group"
                      aria-label={"Choose #{part} colour"}
                      phx-click-away={JS.hide(to: "#avatar-#{part}-color-picker")}
                      phx-window-keydown={JS.hide(to: "#avatar-#{part}-color-picker")}
                      phx-key="escape"
                      style="display: none"
                      class="absolute top-1/2 left-full z-50 ml-1 grid -translate-y-1/2 grid-cols-[repeat(4,1.75rem)] gap-1.5 rounded-base border-2 border-border bg-white p-2 shadow-shadow"
                    >
                      <button
                        :for={{color, index} <- Avatar.colors()}
                        type="button"
                        phx-click={JS.hide(to: "#avatar-#{part}-color-picker")}
                        data-avatar-color-option
                        data-avatar-part={part}
                        data-avatar-value={index}
                        data-avatar-color={color}
                        id={"avatar-#{part}-color-option-#{index}"}
                        aria-label={"Select colour #{index + 1}"}
                        aria-pressed={to_string(@avatar["#{part}_color"] == index)}
                        class={[
                          "size-7 cursor-pointer rounded-full border-2 border-border transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:ring-2 aria-pressed:ring-black aria-pressed:ring-offset-1",
                          @avatar["#{part}_color"] == index && "scale-110"
                        ]}
                        style={"background-color: #{color}"}
                      >
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-avatar-cycle
                    data-avatar-part={part}
                    data-avatar-direction="previous"
                    id={"avatar-#{part}-previous"}
                    aria-label={"Previous #{part} animal"}
                    class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-12 transition-transform hover:scale-105 hover:bg-pink-50 active:scale-95"
                  >
                    <.icon name={:arrow_left} class="size-5 sm:size-6" />
                  </button>
                </div>
                <div class={["col-start-3 flex items-center gap-1.5 sm:gap-2", row]}>
                  <button
                    type="button"
                    data-avatar-cycle
                    data-avatar-part={part}
                    data-avatar-direction="next"
                    id={"avatar-#{part}-next"}
                    aria-label={"Next #{part} animal"}
                    class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-12 transition-transform hover:scale-105 hover:bg-pink-50 active:scale-95"
                  >
                    <.icon name={:arrow_right} class="size-5 sm:size-6" />
                  </button>
                  <button
                    type="button"
                    data-avatar-draw
                    data-avatar-part={part}
                    id={"avatar-#{part}-draw"}
                    aria-label={"Draw your own #{part}"}
                    title={"Draw your own #{part}"}
                    class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:size-12 transition-transform hover:scale-105 hover:bg-pink-50 active:scale-95"
                  >
                    <.icon
                      name={:pencil}
                      class="size-5 sm:size-6"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-avatar-random
            id="randomize-avatar-button"
            class="group relative flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-border bg-yellow-200 px-7 pt-2.5 pb-3.5 text-xl leading-7 font-black transition-all hover:scale-105 hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95"
          >
            <.icon name={:dice_5} class="size-6 transition-transform group-hover:rotate-12" /> Random
          </button>

          <dialog
            id="avatar-drawing-editor"
            data-avatar-drawing-editor
            aria-labelledby="avatar-drawing-heading"
            class="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-[20px] border-2 border-border bg-white p-4 text-foreground shadow-shadow backdrop:bg-gray-950/40 sm:p-6"
          >
            <div class="mb-4 flex items-center justify-between gap-2">
              <h2 id="avatar-drawing-heading" class="text-2xl font-black">
                Draw your own <span data-avatar-drawing-title>part</span>
              </h2>
              <div
                class="h-16 w-14 shrink-0"
                data-avatar-drawing-preview
                aria-label="Character preview"
              >
              </div>
            </div>

            <div class="mb-3 flex gap-2" role="group" aria-label="Brush size">
              <button
                :for={
                  {label, width, size} <- [
                    {"Fine", 2, "size-1"},
                    {"Regular", 6, "size-2"},
                    {"Bold", 10, "size-3"}
                  ]
                }
                type="button"
                id={"avatar-brush-#{width}"}
                data-avatar-brush={width}
                aria-pressed={to_string(width == 6)}
                class="flex flex-1 items-center justify-center gap-2 rounded-base border-2 border-border bg-white px-3 transition-colors hover:bg-pink-100 aria-pressed:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span aria-hidden="true" class={["rounded-full bg-foreground", size]}></span>
                {label}
              </button>
            </div>

            <svg
              data-avatar-drawing-surface
              viewBox="0 0 130 145"
              class="h-[min(45dvh,20rem)] w-full touch-none cursor-crosshair rounded-xl border-2 border-border bg-white"
              aria-label="Drawing surface"
            >
              <rect
                data-avatar-drawing-guide
                x="12"
                y="2"
                width="106"
                height="66"
                rx="10"
                fill="#fce7f3"
              />
              <g
                data-avatar-drawing-strokes
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
              </g>
            </svg>

            <p class="mt-2 text-xs text-gray-600">
              Zoomed in for drawing. The pink area keeps this part inside your character.
            </p>
            <p
              data-avatar-drawing-status
              role="status"
              class="text-xs font-bold text-pink-700"
            >
            </p>

            <div class="mt-4 flex items-center justify-between gap-2">
              <div class="flex gap-1">
                <button
                  type="button"
                  data-avatar-drawing-undo
                  class="flex size-10 cursor-pointer items-center justify-center rounded-base p-0 transition-colors hover:bg-pink-100"
                  aria-label="Undo last stroke"
                >
                  <.icon name={:undo_2} class="size-4" />
                </button>
                <button
                  type="button"
                  data-avatar-drawing-clear
                  class="flex size-10 cursor-pointer items-center justify-center rounded-base p-0 transition-colors hover:bg-pink-100"
                  aria-label="Clear drawing"
                >
                  <.icon name={:trash_2} class="size-4" />
                </button>
              </div>
              <div class="flex gap-2">
                <.button type="button" variant="ghost" data-avatar-drawing-cancel>Cancel</.button>
                <.button type="button" data-avatar-drawing-save>Use drawing</.button>
              </div>
            </div>
          </dialog>
        </section>

        <div
          id="lobby-fields-panel"
          class="flex flex-col items-center gap-8 px-4 pt-10 pb-4 sm:px-10 lg:relative lg:overflow-y-auto lg:pt-6 lg:[@media(max-height:760px)]:gap-4"
        >
          <div class="@container my-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 lg:[@media(max-height:760px)]:gap-4">
            <div
              :if={!@saved_lobby}
              id="home-logo"
              class="flex justify-center py-2 lg:[@media(max-height:760px)]:py-0"
            >
              <.logo size={:hero} />
            </div>

            <label :if={!@saved_lobby} for="name-input" class="block">
              <span class="mb-1 block text-sm font-bold">Your name</span>
              <input
                type="text"
                value={@name}
                name="lobby[name]"
                placeholder="Enter your name"
                maxlength="20"
                class="w-full rounded-base border-2 border-border bg-white px-4 pt-2 pb-3 text-lg font-semibold placeholder:text-gray-500 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
                id="name-input"
                phx-update="ignore"
              />
              <.lobby_error :if={match?({:name, _}, @error)} error={@error} />
            </label>

            <.breadcrumb
              :if={@saved_lobby}
              id="saved-lobby-breadcrumb"
              class="-mb-3 px-1 lg:[@media(max-height:760px)]:-mb-1"
            >
              <:item navigate={~p"/"}>
                <span class="flex items-center gap-1.5">
                  <.icon name={:house} class="size-4" /> Home
                </span>
              </:item>
              <:item>{@saved_lobby.name}</:item>
            </.breadcrumb>

            <.box
              :if={@saved_lobby}
              id="saved-lobby-join-box"
              radius="20px"
              class="space-y-4 bg-white p-5"
            >
              <div class="flex items-start justify-between gap-4">
                <div class="min-w-0">
                  <p class="text-xs text-gray-500">Saved lobby</p>
                  <p id="saved-lobby-name" class="truncate text-2xl font-black">
                    {@saved_lobby.name}
                  </p>
                </div>
                <.link
                  :if={!@current_scope}
                  id="account-log-in"
                  href={~p"/auth/google?#{%{return_to: ~p"/saved-lobby/#{@saved_lobby.name}"}}"}
                  aria-label="Sign in with Google"
                  class="shrink-0 gap-2 rounded-base border-2 border-border bg-yellow-200 pr-3 pl-2 transition-colors hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span class="-mb-1 grid size-6 place-items-center rounded-md bg-white">
                    <.google_logo class="size-4" />
                  </span>
                  Sign in
                </.link>
              </div>
              <label for="name-input" class="block">
                <span class="mb-1 block text-sm font-bold">Your name</span>
                <input
                  type="text"
                  value={@name}
                  name="lobby[name]"
                  placeholder="Enter your name"
                  maxlength="20"
                  class="w-full rounded-base border-2 border-border bg-white px-4 pt-2 pb-3 text-lg font-semibold placeholder:text-gray-500 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
                  id="name-input"
                  phx-update="ignore"
                />
                <.lobby_error :if={@error} error={@error} />
              </label>
              <.button
                type="submit"
                name="lobby[action]"
                value="join_saved_lobby"
                variant="default"
                class="w-full disabled:shadow-none"
                disabled={String.trim(@name) == ""}
                id="join-saved-lobby-button"
                phx-update="ignore"
              >
                Join lobby
              </.button>
            </.box>

            <.box
              :if={@saved_lobby}
              id="saved-lobby-history-box"
              radius="20px"
              class="overflow-hidden bg-white p-0 shadow-none!"
            >
              <section id="saved-lobby-standings" aria-label="Standings" class="p-5">
                <.standings_podium
                  id="saved-lobby-standings-table"
                  standings={@standings}
                  has_games?={@total_games > 0}
                  current_user_id={@current_scope && @current_scope.user.id}
                />
              </section>

              <section id="saved-lobby-recent-games" class="border-t-2 border-border p-5">
                <h2 class="mb-1 text-xl font-black">Recent games</h2>
                <p :if={@recent_games == []} class="py-2 text-sm text-gray-600">
                  No games played here yet. Finish a game in this lobby to record its results and drawings.
                </p>
                <div :if={@recent_games != []} class="-mx-3 space-y-0.5">
                  <.game_summary_row
                    :for={game <- @recent_games}
                    game={game}
                    lobby_name={@saved_lobby.name}
                    id={"recent-game-#{game.id}"}
                    back={%{from: "lobby"}}
                  />
                  <div class="mx-3 my-1.5 border-t-3 border-dotted border-pink-300"></div>
                  <.link
                    id="saved-lobby-see-all-games"
                    navigate={~p"/saved-lobby/#{@saved_lobby.name}/history"}
                    class="group flex items-center justify-between rounded-xl px-3 pt-1.5 pb-2.5 text-lg leading-tight font-bold transition-colors hover:bg-pink-100 focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    See all
                    <.icon
                      name={:chevron_right}
                      class="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
                    />
                  </.link>
                </div>
              </section>
            </.box>

            <div :if={!@saved_lobby} class="grid gap-5 @lg:grid-cols-2">
              <button
                type="submit"
                name="lobby[action]"
                value="create"
                disabled={String.trim(@name) == "" || String.trim(@room_code) != ""}
                id="create-room-button"
                phx-update="ignore"
                class="group relative flex min-h-64 cursor-pointer flex-col justify-end overflow-hidden rounded-[20px] border-2 border-border bg-pink-300 p-5 text-left shadow-shadow transition-all enabled:hover:bg-pink-400 enabled:active:translate-1 enabled:active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-pink-200 disabled:shadow-none"
              >
                <img
                  src={~p"/images/home/mode-classic.png"}
                  alt=""
                  class="absolute top-2 right-3 w-38 group-disabled:opacity-60"
                />
                <span class="relative text-3xl font-black group-disabled:opacity-60">
                  Create room
                </span>
                <span class="relative text-sm group-disabled:opacity-60">
                  Start a game and share the code
                </span>
              </button>
              <label
                for="room-code-input"
                id="join-room-card"
                class="relative flex min-h-64 cursor-pointer flex-col justify-end rounded-[20px] border-2 border-border bg-white p-5 pt-32 shadow-shadow transition-all hover:bg-pink-50 has-[#join-button:enabled]:bg-pink-300 has-[#join-button:enabled:hover]:bg-pink-400 has-[#join-button:enabled:active]:translate-1 has-[#join-button:enabled:active]:shadow-none"
              >
                <img
                  src={~p"/images/home/mode-teams.png"}
                  alt=""
                  class="absolute top-1 right-3 w-40"
                />
                <span class="relative mb-3 text-3xl font-black">Join a friend</span>
                <input
                  type="text"
                  value={@room_code}
                  name="lobby[room_code]"
                  placeholder="Room name"
                  aria-label="Room name"
                  class="relative z-20 h-11 w-full rounded-base border-2 border-border bg-white px-3 pt-1 pb-2 font-semibold placeholder:text-gray-500 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
                  id="room-code-input"
                  phx-update="ignore"
                />
                <.lobby_error :if={match?({:room, _}, @error)} error={@error} />
                <button
                  type="submit"
                  name="lobby[action]"
                  value="join"
                  disabled={String.trim(@name) == "" || String.trim(@room_code) == ""}
                  id="join-button"
                  phx-update="ignore"
                  aria-label="Join room"
                  class="absolute inset-0 z-10 cursor-pointer rounded-[18px] focus-visible:outline-2 focus-visible:outline-offset-4 disabled:pointer-events-none"
                >
                </button>
              </label>
            </div>

            <.link
              :if={!@saved_lobby && !@current_scope}
              id="account-log-in"
              href={~p"/auth/google"}
              class="group flex items-center gap-3 rounded-[20px] border-2 border-border bg-yellow-200 px-4 py-3 shadow-shadow transition-all hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-1 active:shadow-none"
            >
              <span class="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-border bg-white">
                <.google_logo class="size-6" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xl leading-tight font-black">Sign in</span>
                <span class="block text-sm leading-tight">
                  Sign in with Google to save your avatar and game history
                </span>
              </span>
              <.icon
                name={:arrow_right}
                class="size-5 shrink-0 transition-transform group-hover:translate-x-1"
              />
            </.link>

            <section
              :if={!@saved_lobby && @my_saved_lobbies != []}
              id="my-saved-lobbies"
              aria-labelledby="my-saved-lobbies-heading"
            >
              <h2
                id="my-saved-lobbies-heading"
                class="mb-3 flex items-center gap-2 text-xl font-black"
              >
                <.icon name={:bookmark} class="size-5" /> Saved lobbies
              </h2>
              <ul class="grid gap-3">
                <li :for={lobby <- @my_saved_lobbies}>
                  <.link
                    navigate={~p"/saved-lobby/#{lobby.name}"}
                    id={"my-saved-lobby-#{lobby.name}"}
                    class="group flex h-full items-center gap-3 rounded-xl border-2 border-border bg-white px-4 pt-2 pb-3 shadow-shadow transition-all hover:bg-pink-100 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-1 active:shadow-none"
                  >
                    <span class="@container min-w-0 flex-1">
                      <span class="block truncate text-lg font-black">{lobby.name}</span>
                      <span :if={lobby.created?} class="block text-xs text-gray-500">
                        You are the owner
                      </span>
                      <span
                        :if={presence = online_presence(@lobby_presence, lobby.name)}
                        id={"my-saved-lobby-#{lobby.name}-presence"}
                        class="mt-1.5 flex items-center gap-2"
                      >
                        <span class="flex">
                          <span
                            :for={{player, index} <- Enum.with_index(Enum.take(presence.players, 19))}
                            class={["not-first:-ml-2", avatar_visibility(index)]}
                          >
                            <span class="photo">
                              <.flamingo_avatar avatar={player.avatar} label={player.name} />
                            </span>
                          </span>
                          <span
                            :for={
                              {hidden_count, visibility} <- overflow_chips(length(presence.players))
                            }
                            class={[
                              "relative -ml-2 size-8 shrink-0 items-center justify-center rounded-[9px] bg-foreground pb-0.5 text-xs font-black text-white",
                              visibility
                            ]}
                          >
                            +{hidden_count}
                          </span>
                        </span>
                        <span class="text-xs font-bold text-green-700">
                          {presence_label(presence)}
                        </span>
                      </span>
                    </span>
                    <.icon
                      name={:arrow_right}
                      class="size-5 shrink-0 transition-transform group-hover:translate-x-1"
                    />
                  </.link>
                </li>
              </ul>
            </section>
          </div>
          <div class="menu-utilities">
            <Layouts.sound_volume class="flex items-center" slider_class="w-24" />
            <FlamingoWeb.Changelog.feed />
          </div>
        </div>
      </.form>
      <Layouts.account_menu current_scope={@current_scope} />
    </Layouts.app>
    """
  end

  attr :error, :any, required: true

  defp lobby_error(assigns) do
    ~H"""
    <span
      id="lobby-error"
      role="alert"
      class="relative mt-1 block leading-tight font-bold text-red-950"
    >
      {elem(@error, 1)}
    </span>
    """
  end

  def handle_info({:saved_lobby_presence, name, presence}, socket),
    do: {:noreply, update(socket, :lobby_presence, &Map.put(&1, name, presence))}

  def handle_event("save_avatar", %{"avatar" => avatar}, socket) do
    if scope = socket.assigns.current_scope do
      case Accounts.update_avatar(scope, avatar) do
        {:ok, user} ->
          standings =
            Enum.map(socket.assigns.standings, fn
              %{user_id: id} = row when id == user.id -> %{row | avatar: user.avatar}
              row -> row
            end)

          {:reply, %{saved: true},
           assign(socket,
             current_scope: %{scope | user: user},
             avatar: user.avatar,
             standings: standings
           )}

        {:error, _changeset} ->
          {:reply, %{saved: false}, socket}
      end
    else
      {:reply, %{saved: false}, socket}
    end
  end

  def handle_event("create_room", _params, socket) do
    create_room(socket)
  end

  def handle_event("join_room", _params, socket) do
    join_room(socket)
  end

  def handle_event("submit_lobby", %{"lobby" => params}, socket) do
    socket =
      assign(socket,
        name: params["name"] || "",
        room_code: params["room_code"] || "",
        avatar: Avatar.normalize(params),
        error: nil
      )

    submit_lobby(socket, params["action"])
  end

  defp submit_lobby(%{assigns: %{saved_lobby: %{}}} = socket, _action),
    do: join_saved_lobby(socket)

  defp submit_lobby(socket, "create"), do: create_room(socket)
  defp submit_lobby(socket, "join"), do: join_room(socket)

  defp submit_lobby(socket, _action) do
    if String.trim(socket.assigns.room_code) == "" do
      create_room(socket)
    else
      join_room(socket)
    end
  end

  defp create_room(socket) do
    name = String.trim(socket.assigns.name)

    if name == "" do
      {:noreply, assign(socket, error: {:name, "Name cannot be empty"})}
    else
      with {:ok, room_id} <- Rooms.create_room(),
           {:ok, resume_token, _snapshot} <-
             Rooms.join(room_id, name, socket.assigns.avatar, user_id(socket)) do
        {:noreply, enter_room(socket, name, room_id, resume_token)}
      else
        _ -> {:noreply, assign(socket, error: {:name, "Failed to create room"})}
      end
    end
  end

  defp join_room(socket) do
    name = String.trim(socket.assigns.name)
    code = String.trim(socket.assigns.room_code)

    cond do
      name == "" ->
        {:noreply, assign(socket, error: {:name, "Name cannot be empty"})}

      code == "" ->
        {:noreply, assign(socket, error: {:room, "Room code cannot be empty"})}

      true ->
        case Rooms.join(code, name, socket.assigns.avatar, user_id(socket)) do
          {:ok, resume_token, _snapshot} ->
            {:noreply, enter_room(socket, name, code, resume_token)}

          {:error, :not_found} ->
            {:noreply, assign(socket, error: {:room, "Room not found"})}

          {:error, :arena_full} ->
            {:noreply, assign(socket, error: {:room, "This Arena match is full."})}

          {:error, :horse_full} ->
            {:noreply, assign(socket, error: {:room, "This Horse match is full."})}
        end
    end
  end

  defp join_saved_lobby(socket) do
    name = String.trim(socket.assigns.name)

    with {:name, true} <- {:name, name != ""},
         {:ok, room_id} <- Rooms.open_saved_lobby(socket.assigns.saved_lobby.name),
         {:ok, resume_token, _snapshot} <-
           Rooms.join(room_id, name, socket.assigns.avatar, user_id(socket)) do
      {:noreply, enter_room(socket, name, room_id, resume_token)}
    else
      {:name, false} ->
        {:noreply, assign(socket, error: {:name, "Name cannot be empty"})}

      {:error, :arena_full} ->
        {:noreply, assign(socket, error: {:name, "This Arena match is full."})}

      {:error, :horse_full} ->
        {:noreply, assign(socket, error: {:name, "This Horse match is full."})}

      _ ->
        {:noreply, assign(socket, error: {:name, "Couldn't open the saved lobby. Try again."})}
    end
  end

  defp enter_room(socket, name, room_id, resume_token) do
    if scope = socket.assigns.current_scope, do: Accounts.update_player_name(scope, name)
    push_navigate(socket, to: ~p"/game/#{room_id}?resume_token=#{resume_token}")
  end

  # Subscribes before reading so a change in between still arrives as a message.
  defp watch_presence(lobbies) do
    for %{name: name} <- lobbies,
        :ok = Rooms.subscribe_saved_lobby_presence(name),
        {:ok, presence} <- [Rooms.saved_lobby_presence(name)],
        into: %{},
        do: {name, presence}
  end

  defp online_presence(lobby_presence, name) do
    case lobby_presence[name] do
      %{players: [_ | _]} = presence -> presence
      _ -> nil
    end
  end

  @avatar_tiers [
    {3, nil, "flex @2xs:hidden"},
    {5, "hidden @2xs:block", "hidden @2xs:flex @xs:hidden"},
    {7, "hidden @xs:block", "hidden @xs:flex @md:hidden"},
    {13, "hidden @md:block", "hidden @md:flex @xl:hidden"},
    {19, "hidden @xl:block", "hidden @xl:flex"}
  ]

  defp avatar_visibility(index) do
    {_fits, visibility, _chip} = Enum.find(@avatar_tiers, fn {fits, _, _} -> index < fits end)
    visibility
  end

  defp overflow_chips(count) do
    for {fits, _visibility, chip} <- @avatar_tiers, count > fits, do: {count - fits, chip}
  end

  defp presence_label(%{players: players, playing?: playing?}) do
    count = length(players)
    "#{count} #{if playing?, do: "playing", else: "in the lobby"}"
  end

  defp user_id(socket) do
    if scope = socket.assigns.current_scope, do: scope.user.id
  end
end
