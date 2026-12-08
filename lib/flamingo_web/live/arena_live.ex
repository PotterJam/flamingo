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
    <Layouts.app flash={@flash} background="" show_logo={false}>
      <main id="arena-game" class="fixed inset-0 grid cursor-none place-items-center bg-stone-900 p-4">
        <canvas
          :if={@resume_token}
          id="arena-game-canvas"
          phx-hook="ArenaGame"
          phx-update="ignore"
          data-room={@room_id}
          data-token={@resume_token}
          data-fog={to_string(@fog)}
          class="max-h-full max-w-full bg-stone-100"
        />
        <p
          :if={@winner}
          id="arena-winner"
          class="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded border-2 border-black bg-white px-4 py-2 font-bold"
        >
          {@winner} wins
        </p>
        <.button
          :if={@viewer_id && @viewer_id == @host_id}
          id="arena-end"
          size="sm"
          phx-click="end"
          class="absolute top-4 right-4"
        >
          Back to lobby
        </.button>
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
