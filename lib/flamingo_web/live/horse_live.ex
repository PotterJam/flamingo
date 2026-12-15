defmodule FlamingoWeb.HorseLive do
  use FlamingoWeb, :live_view

  alias Flamingo.Rooms
  alias FlamingoWeb.RoomRoute

  def mount(%{"room_id" => room_id}, _session, socket),
    do: {:ok, assign(socket, room_id: room_id, resume_token: nil, viewer_id: nil, host_id: nil)}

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
      <main id="horse-game" class="fixed inset-0 overflow-auto">
        <div
          :if={@resume_token}
          id="horse-stage"
          phx-hook="HorseGame"
          phx-update="ignore"
          data-room={@room_id}
          data-token={@resume_token}
        >
          <header>
            <strong id="horse-phase">Connecting</strong>
            <span id="horse-round"></span>
            <span id="horse-clock"></span>
          </header>
          <div class="relative">
            <canvas id="horse-game-canvas" width="1920" height="896" aria-label="Factory course" />
            <section id="horse-pick" hidden></section>
            <section id="horse-results" hidden></section>
          </div>
          <footer>
            <div id="horse-hint" aria-live="polite"></div>
            <div id="horse-actions"></div>
          </footer>
        </div>
        <div id="horse-toolbar">
          <Layouts.sound_volume class="horse-volume" />
          <button :if={@viewer_id && @viewer_id == @host_id} id="horse-end" phx-click="end">
            Back to lobby
          </button>
        </div>
      </main>
    </Layouts.app>
    """
  end

  def handle_event("end", _params, socket) do
    unless socket.assigns.ended, do: Rooms.command(socket.assigns.room_id, :end)
    Rooms.return_to_lobby(socket.assigns.room_id)

    {:noreply, socket}
  end

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}

  defp apply_snapshot(socket, snapshot),
    do:
      assign(socket,
        viewer_id: snapshot.viewer_id,
        host_id: snapshot.host_id,
        ended: snapshot.phase == :ended
      )
end
