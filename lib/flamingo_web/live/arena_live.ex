defmodule FlamingoWeb.ArenaLive do
  use FlamingoWeb, :live_view

  alias Flamingo.Rooms
  alias FlamingoWeb.RoomRoute

  def mount(%{"room_id" => room_id}, _session, socket) do
    {:ok,
     assign(socket,
       room_id: room_id,
       resume_token: nil,
       viewer_id: nil,
       host_id: nil,
       fog: true,
       winner: nil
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
        <canvas
          :if={@resume_token}
          id="arena-game-canvas"
          phx-hook="ArenaGame"
          phx-update="ignore"
          data-room={@room_id}
          data-token={@resume_token}
          data-fog={to_string(@fog)}
          class="size-full cursor-none"
        />
        <p
          :if={@winner}
          id="arena-winner"
          class="arena-title pointer-events-none absolute top-1/3 left-1/2 w-max max-w-4/5 -translate-x-1/2 -translate-y-1/2"
        >
          {@winner} wins
        </p>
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

  def handle_event("end", _params, socket) do
    with :ok <- Rooms.command(socket.assigns.room_id, :end),
         do: Rooms.return_to_lobby(socket.assigns.room_id)

    {:noreply, socket}
  end

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}

  defp apply_snapshot(socket, snapshot),
    do:
      assign(socket,
        viewer_id: snapshot.viewer_id,
        host_id: snapshot.host_id,
        fog: snapshot.fog,
        winner: snapshot.winner
      )
end
