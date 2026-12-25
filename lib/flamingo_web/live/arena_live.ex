defmodule FlamingoWeb.ArenaLive do
  use FlamingoWeb, :live_view

  alias Flamingo.Rooms
  alias FlamingoWeb.{ArenaGrenadeJig, RoomRoute}

  @dev_routes Application.compile_env(:flamingo, :dev_routes, false)

  def mount(%{"room_id" => room_id}, session, socket) do
    {:ok,
     socket
     |> stream(:scores, [])
     |> assign(
       dev_routes: @dev_routes,
       room_id: room_id,
       playtest: session["arena_playtest"] == room_id,
       resume_token: nil,
       viewer_id: nil,
       host_id: nil,
       finished: false,
       fog: true,
       jig: nil,
       result: nil
     )}
  end

  def handle_params(%{"resume_token" => token}, _uri, socket) do
    if connected?(socket) do
      case Rooms.connect(socket.assigns.room_id, token) do
        {:ok, snapshot} ->
          {:noreply,
           socket |> assign(:resume_token, token) |> RoomRoute.route(snapshot, &apply_snapshot/2)}

        {:error, _reason} ->
          {:noreply, push_navigate(socket, to: ~p"/")}
      end
    else
      {:noreply, assign(socket, :resume_token, token)}
    end
  end

  def handle_params(_params, _uri, socket), do: {:noreply, push_navigate(socket, to: ~p"/")}

  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} background="" show_logo={false} show_sound_controls={false}>
      <main id="arena-game" class="arena-ui fixed inset-0">
        <div
          id="arena-world"
          phx-update="ignore"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0"
        >
        </div>
        <canvas
          :if={@resume_token}
          id="arena-game-canvas"
          phx-hook="ArenaGame"
          phx-update="ignore"
          data-room={@room_id}
          data-token={@resume_token}
          data-fog={to_string(@fog)}
          data-grenade={match?(%{using: :tuned}, @jig) && Jason.encode!(@jig.tuned)}
          class="relative size-full cursor-none"
        />
        <div :if={!@result} id="arena-roster">
          <.scores scores={@streams.scores} viewer={@viewer_id} roster={true} />
        </div>
        <output id="arena-countdown" phx-update="ignore" aria-label="Seconds to start"></output>
        <div
          :if={@dev_routes}
          id="arena-performance"
          phx-update="ignore"
          class="pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 select-none"
          hidden
        >
          <strong></strong>
          <span></span>
          <canvas width="300" height="24" aria-hidden="true"></canvas>
          <pre class="mx-auto w-fit text-left"></pre>
        </div>
        <canvas
          id="arena-crosshair"
          phx-update="ignore"
          aria-hidden="true"
          class="pointer-events-none absolute top-0 left-0"
          hidden
        />
        <section :if={@finished} id="arena-final" aria-label="Final standings">
          <img src={"/images/arena/winners/#{@result.animal}.webp"} alt="" />
          <div class="arena-final-plate">
            <div class="arena-board" style={"--letters: #{String.length(@result.name)}"}>
              <h1>Match winner</h1>
              <strong>{@result.name}</strong>
              <.scores scores={@streams.scores} viewer={@viewer_id} roster={false} />
              <button
                :if={@viewer_id == @host_id}
                id="arena-return"
                class="arena-test-action"
                phx-click="return"
              >
                Back to lobby
              </button>
              <p :if={@viewer_id != @host_id}>Waiting for host</p>
            </div>
          </div>
        </section>
        <.result :if={@result && !@finished} result={@result} />
        <div :if={@playtest} class="absolute top-4 left-4 flex gap-2">
          <button id="arena-enable-sound" class="arena-test-action" hidden>Enable sound</button>
          <button id="arena-refill" class="arena-test-action" phx-click="refill" hidden>
            Refill grenade
          </button>
          <button id="arena-respawn" class="arena-test-action" phx-click="respawn" hidden>
            Respawn
          </button>
        </div>
        <ArenaGrenadeJig.panel :if={@playtest && @jig} jig={@jig} />
        <dialog id="arena-menu" aria-label="Game menu" phx-mounted={JS.ignore_attributes("open")}>
          <div class="arena-options">
            <button id="arena-resume" commandfor="arena-menu" command="close">Resume</button>
            <button
              :if={@viewer_id && @viewer_id == @host_id}
              id="arena-lobby"
              commandfor="arena-confirm"
              command="show-modal"
            >
              Back to lobby
            </button>
            <Layouts.sound_volume class="arena-volume" variant={:label} slider_class="w-full" />
          </div>
          <dialog
            :if={@viewer_id && @viewer_id == @host_id}
            id="arena-confirm"
            aria-labelledby="arena-confirm-title"
            phx-mounted={JS.ignore_attributes("open")}
          >
            <div class="arena-options">
              <p id="arena-confirm-title">End match for everyone?</p>
              <button id="arena-cancel" commandfor="arena-confirm" command="close">Cancel</button>
              <button id="arena-end" phx-click="end">End match</button>
            </div>
          </dialog>
        </dialog>
      </main>
    </Layouts.app>
    """
  end

  defp scores(assigns) do
    ~H"""
    <ol id="arena-scores" phx-update="stream" aria-label="Rounds won">
      <li
        :for={{id, player} <- @scores}
        id={id}
        aria-current={player.id == @viewer && "true"}
        data-dead={!player.alive}
      >
        <img src={"/images/arena/winners/#{player.animal}.webp"} alt="" />
        <button
          :if={@roster}
          id={"watch-#{player.id}"}
          type="button"
          aria-label={"Watch #{player.name}"}
          data-watch={player.id}
          disabled
        />
        <span>{player.name}</span>
        <b>{player.wins}</b>
      </li>
    </ol>
    """
  end

  defp result(%{result: :draw} = assigns) do
    ~H"""
    <div id="arena-draw" class="arena-result" role="status">
      <strong>Draw</strong>
    </div>
    """
  end

  defp result(assigns) do
    ~H"""
    <section
      id={"arena-winner-#{@result.round}"}
      class={["arena-result", @result.match && "arena-match"]}
      role="status"
      hidden
      data-animal={@result.animal}
      data-elapsed={@result.elapsed}
      style={"--duration: #{@result.duration}ms"}
      phx-update="ignore"
      phx-mounted={JS.dispatch("arena:winner")}
    >
      <div class="arena-strip">
        <img src={"/images/arena/winners/#{@result.animal}.webp"} alt="" />
        <div class="arena-plate">
          <div class="arena-caption">
            <span>{if @result.match, do: "Match winner", else: "Round winner"}</span>
            <strong>{@result.name}</strong>
            <div class="arena-tally">
              <span>{@result.kills} {if @result.kills == 1, do: "kill", else: "kills"}</span>
              <i :for={at <- @result.marks} style={"--shot: #{at}ms"} aria-hidden="true"></i>
            </div>
          </div>
        </div>
      </div>
    </section>
    """
  end

  def handle_event("return", _params, socket) do
    Rooms.return_to_lobby(socket.assigns.room_id)
    {:noreply, socket}
  end

  def handle_event("respawn", _params, %{assigns: %{playtest: true}} = socket) do
    Rooms.command(socket.assigns.room_id, :respawn)
    {:noreply, socket}
  end

  def handle_event("refill", _params, %{assigns: %{playtest: true}} = socket) do
    Rooms.command(socket.assigns.room_id, :refill)
    {:noreply, socket}
  end

  def handle_event("tune", %{"tuning" => params}, %{assigns: %{playtest: true}} = socket),
    do: tune(socket, %{using: :tuned, tuned: ArenaGrenadeJig.parse(params)})

  def handle_event("reset-tuning", _params, %{assigns: %{playtest: true}} = socket),
    do: tune(socket, %{using: :tuned, tuned: ArenaGrenadeJig.start()})

  def handle_event("use", %{"using" => "tuned"}, %{assigns: %{playtest: true}} = socket),
    do: tune(socket, %{using: :tuned})

  def handle_event("use", %{"using" => "default"}, %{assigns: %{playtest: true}} = socket),
    do: tune(socket, %{using: :default})

  def handle_event("swap", _params, %{assigns: %{playtest: true, jig: jig}} = socket),
    do: tune(socket, %{using: if(jig.using == :tuned, do: :default, else: :tuned)})

  def handle_event("reset-room", _params, %{assigns: %{playtest: true}} = socket) do
    Rooms.command(socket.assigns.room_id, :reset_room)
    {:noreply, socket}
  end

  def handle_event("end", _params, socket) do
    with :ok <- Rooms.command(socket.assigns.room_id, :end),
         do: Rooms.return_to_lobby(socket.assigns.room_id)

    {:noreply, socket}
  end

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}

  defp tune(socket, changes) do
    Rooms.command(socket.assigns.room_id, {:tune_grenades, changes})
    {:noreply, socket}
  end

  defp jig({:grenade, jig}), do: jig
  defp jig(_practice), do: nil

  defp apply_snapshot(socket, snapshot),
    do:
      socket
      |> stream(:scores, snapshot.scores, reset: true)
      |> assign(
        finished: snapshot.phase == :ended and match?(%{match: true}, snapshot.result),
        viewer_id: snapshot.viewer_id,
        host_id: snapshot.host_id,
        fog: snapshot.fog,
        jig: jig(snapshot.practice),
        result: snapshot.result
      )
end
