defmodule FlamingoWeb.ChameleonLive do
  use FlamingoWeb, :live_view

  alias Flamingo.Rooms
  alias FlamingoWeb.RoomRoute

  def mount(%{"room_id" => room_id}, _session, socket) do
    {:ok,
     assign(socket,
       room_id: room_id,
       resume_token: nil,
       viewer_id: nil,
       variant: :diorama,
       phase: nil,
       role: :spectator,
       players: %{},
       host_id: nil,
       round: 0,
       rounds: 0,
       seeker_id: nil,
       taps: 0,
       max_taps: 0,
       finds: [],
       found_counts: %{},
       hiders: [],
       flamingos: [],
       scores: %{},
       round_points: %{},
       final_result: nil,
       turn_end_time: nil,
       sent: %{seed: nil, versions: %{}}
     )}
  end

  def handle_params(%{"resume_token" => token}, _uri, socket) do
    if connected?(socket) do
      case Rooms.connect(socket.assigns.room_id, token) do
        {:ok, snapshot} ->
          {:noreply, socket |> assign(:resume_token, token) |> route_snapshot(snapshot)}

        {:error, _reason} ->
          {:noreply, push_navigate(socket, to: ~p"/")}
      end
    else
      {:noreply, assign(socket, :resume_token, token)}
    end
  end

  def handle_params(_params, _uri, socket), do: {:noreply, push_navigate(socket, to: ~p"/")}

  @box "rounded-base border-2 border-border bg-paper shadow-[0_3px_0_#111827]"

  def render(assigns) do
    assigns =
      assign(assigns,
        box: @box,
        title: if(assigns.variant == :stalk, do: "Hide & Seek", else: "Diorama"),
        phase_label: phase_label(assigns.phase),
        hint: hint(assigns),
        blind?: assigns.variant == :stalk and assigns.role == :seeker and assigns.phase == :hide,
        standings: standings(assigns),
        seeking?: assigns.phase == :seek,
        tagged: Enum.count(assigns.flamingos, & &1.tagged)
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      background=""
      show_sound_controls={false}
      show_logo={false}
      preload_sounds={false}
    >
      <main id="chameleon-game" class="fixed inset-0 overflow-hidden bg-pink-200 select-none">
        <div id="chameleon-stage" phx-hook="Chameleon" phx-update="ignore" class="absolute inset-0">
        </div>

        <div
          :if={@blind?}
          id="chameleon-blindfold"
          class="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-gray-900/80"
        >
          <p class="text-2xl font-black text-white">Eyes shut. The others are hiding.</p>
        </div>

        <div class="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-3">
          <div class={[@box, "pointer-events-auto flex items-center gap-3 px-3 py-1.5 text-sm"]}>
            <span class="font-black">{@title}</span>
            <span id="chameleon-round" class="text-gray-600">Round {@round}/{@rounds}</span>
          </div>

          <div
            :if={@phase in [:hide, :seek, :reveal]}
            class={[@box, "flex items-center gap-2 px-3 py-1.5 text-sm font-black"]}
          >
            <span id="chameleon-phase">{@phase_label}</span>
            <span
              id="chameleon-timer"
              phx-hook="CountdownTimer"
              phx-update="ignore"
              data-end-time={@turn_end_time && DateTime.to_iso8601(@turn_end_time)}
              class="min-w-6 rounded bg-pink-400 px-1.5 text-center tabular-nums"
            >
            </span>
          </div>

          <div class={[@box, "flex items-center gap-3 px-3 py-1.5 text-sm font-bold"]}>
            <%= if @variant == :diorama do %>
              <span :if={@seeking? and @role != :spectator} id="chameleon-taps">
                Taps {@taps}/{@max_taps}
              </span>
              <span id="chameleon-found">
                Found {Map.get(@found_counts, @viewer_id, 0)}/{max(length(@hiders) - 1, 0)}
              </span>
            <% else %>
              <span id="chameleon-role">{role_label(@role)}</span>
              <span id="chameleon-tagged">Tagged {@tagged}/{length(@hiders)}</span>
            <% end %>
          </div>
        </div>

        <ol
          id="chameleon-scores"
          class={[@box, "absolute top-16 right-3 z-20 w-48 space-y-1 px-3 py-2 text-sm"]}
        >
          <li :for={row <- @standings} id={"score-#{row.id}"} class="flex items-center gap-2">
            <span
              class="size-3 shrink-0 rounded-full border-2 border-border"
              style={"background:#{row.color}"}
            />
            <span class={["flex-1 truncate", row.id == @viewer_id && "font-black"]}>
              {row.name}
            </span>
            <span :if={row.gain > 0} class="text-xs font-bold text-teal-700">+{row.gain}</span>
            <span class="tabular-nums">{row.score}</span>
          </li>
        </ol>

        <p
          :if={@hint}
          id="chameleon-hint"
          class={[@box, "absolute bottom-3 left-1/2 z-20 -translate-x-1/2 px-3 py-1.5 text-sm"]}
        >
          {@hint}
        </p>

        <div
          :if={@phase == :game_ended && @final_result}
          id="chameleon-results"
          class="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4"
        >
          <.card class="w-full max-w-md bg-paper p-6 text-center">
            <.icon name={:trophy} class="mx-auto size-10 text-amber-500" />
            <h2 class="mt-2 text-2xl font-black uppercase">
              {@players[@final_result.winner_id][:name]} wins!
            </h2>
            <ol class="mt-4 space-y-2 text-left">
              <li
                :for={row <- @final_result.standings}
                id={"standing-#{row.id}"}
                class="flex items-center gap-3 rounded-base border-2 border-border px-3 py-2"
              >
                <span class="w-6 font-black">{row.place}.</span>
                <span class="flex-1 truncate font-bold">{@players[row.id][:name]}</span>
                <span class="tabular-nums">{row.score}</span>
              </li>
            </ol>
            <div :if={@viewer_id == @host_id} class="mt-5 flex justify-center gap-2">
              <.button id="chameleon-rematch" phx-click="rematch">Rematch</.button>
              <.button id="chameleon-lobby" variant="neutral" phx-click="return_to_lobby">
                Back to lobby
              </.button>
            </div>
            <p :if={@viewer_id != @host_id} class="mt-5 text-sm text-gray-600">
              Waiting for the host…
            </p>
          </.card>
        </div>
      </main>
    </Layouts.app>
    """
  end

  defp phase_label(:hide), do: "Hide"
  defp phase_label(:seek), do: "Seek"
  defp phase_label(:reveal), do: "Reveal"
  defp phase_label(_), do: ""

  defp role_label(:seeker), do: "You're seeking"
  defp role_label(:hider), do: "You're hiding"
  defp role_label(_), do: "Watching"

  defp hint(%{role: :spectator, phase: phase}) when phase in [:hide, :seek],
    do: "You're watching."

  defp hint(%{variant: :diorama, phase: :seek}),
    do: "Click flamingos you spot. Misses cost a tap. Drag to spin, scroll to zoom."

  defp hint(%{variant: :stalk, phase: phase, role: :hider}) when phase in [:hide, :seek],
    do: "WASD move, Space/Shift float, Q/E turn, R/T tilt, F paint, H honk, V shadow."

  defp hint(%{phase: :hide, role: :both}),
    do:
      "Paint yourself, then walk (WASD) to a hiding spot. Drag to look, scroll to zoom, Q/E to turn."

  defp hint(%{variant: :stalk, phase: :seek, role: :seeker}),
    do:
      "WASD to walk, drag to look. Listen for honks. Click a flamingo up close to tag it. Wrong tags cost 5s."

  defp hint(_), do: nil

  defp standings(assigns) do
    assigns.players
    |> Map.values()
    |> Enum.map(fn p ->
      %{
        id: p.id,
        name: p.name,
        color: p.color,
        score: Map.get(assigns.scores, p.id, 0),
        gain: Map.get(assigns.round_points, p.id, 0)
      }
    end)
    |> Enum.sort_by(&{-&1.score, &1.name})
  end

  @hex ~r/^#[0-9a-fA-F]{6}$/
  @poses ~w(stand perch tuck)

  def handle_event(
        "move",
        %{
          "pos" => [x, y, z],
          "yaw" => yaw,
          "pitch" => pitch,
          "shadow" => shadow,
          "pose" => pose,
          "moving" => moving
        },
        socket
      )
      when is_number(x) and is_number(y) and is_number(z) and is_number(yaw) and
             is_number(pitch) and is_boolean(shadow) and pose in @poses and is_boolean(moving) do
    Rooms.draw_event(socket.assigns.room_id, %{
      kind: :move,
      pos: [x, y, z],
      yaw: yaw,
      pitch: pitch,
      shadow: shadow,
      pose: pose,
      moving: moving
    })

    {:noreply, socket}
  end

  def handle_event("paint", %{"ops" => ops, "clear" => clear}, socket)
      when is_list(ops) and is_boolean(clear) do
    parsed =
      for [color, faces] <- ops,
          is_nil(color) or (is_binary(color) and color =~ @hex),
          is_list(faces),
          do: {color, Enum.filter(faces, &(is_integer(&1) and &1 in 0..40_000))}

    Rooms.draw_event(socket.assigns.room_id, %{kind: :paint, ops: parsed, clear: clear})
    {:noreply, socket}
  end

  def handle_event("call", %{"pos" => [x, _y, z]}, socket) when is_number(x) and is_number(z) do
    Rooms.draw_event(socket.assigns.room_id, %{kind: :call, pos: [x, 0.0, z]})
    {:noreply, socket}
  end

  def handle_event("tap", %{"target" => target, "point" => [x, y, z]}, socket)
      when (is_nil(target) or is_binary(target)) and is_number(x) and is_number(y) and
             is_number(z) do
    {:reply, reply(Rooms.command(socket.assigns.room_id, {:tap, target, [x, y, z]})), socket}
  end

  def handle_event("tag", %{"target" => target}, socket) when is_binary(target),
    do: {:reply, reply(Rooms.command(socket.assigns.room_id, {:tag, target})), socket}

  def handle_event("rematch", _params, socket) do
    Rooms.command(socket.assigns.room_id, :rematch)
    {:noreply, socket}
  end

  def handle_event("return_to_lobby", _params, socket) do
    Rooms.return_to_lobby(socket.assigns.room_id)
    {:noreply, socket}
  end

  def handle_event(_event, _params, socket), do: {:noreply, socket}

  defp reply({:found, id}), do: %{result: "found", id: id}
  defp reply(:miss), do: %{result: "miss"}
  defp reply({:error, reason}), do: %{result: "error", reason: reason}
  defp reply(_), do: %{result: "miss"}

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, route_snapshot(socket, snapshot)}

  def handle_info({:draw_event, delta}, socket),
    do: {:noreply, push_event(socket, "chameleon_delta", delta)}

  def handle_info(_message, socket), do: {:noreply, socket}

  defp route_snapshot(socket, snapshot),
    do: RoomRoute.route(socket, snapshot, &apply_snapshot/2)

  defp apply_snapshot(socket, snapshot) do
    sent = socket.assigns.sent
    seed = snapshot.scene && snapshot.scene.seed
    changed = for {id, v} <- snapshot.versions, sent.versions[id] != v, do: id

    client = %{
      variant: snapshot.variant,
      phase: snapshot.phase,
      viewer_id: snapshot.viewer_id,
      role: snapshot.role,
      round: snapshot.round,
      seeker_id: snapshot.seeker_id,
      flamingos: snapshot.flamingos,
      finds: snapshot.finds,
      players:
        Map.new(snapshot.players, fn {id, p} -> {id, Map.take(p, [:name, :color, :bot])} end),
      scene: if(seed != sent.seed, do: snapshot.scene),
      skins: Map.take(snapshot.skins, changed),
      versions: snapshot.versions
    }

    socket
    |> assign(
      viewer_id: snapshot.viewer_id,
      variant: snapshot.variant,
      phase: snapshot.phase,
      role: snapshot.role,
      players: snapshot.players,
      host_id: snapshot.host_id,
      round: snapshot.round,
      rounds: snapshot.rounds,
      seeker_id: snapshot.seeker_id,
      taps: snapshot.taps,
      max_taps: snapshot.max_taps,
      finds: snapshot.finds,
      found_counts: snapshot.found_counts,
      hiders: snapshot.hiders,
      flamingos: snapshot.flamingos,
      scores: snapshot.scores,
      round_points: snapshot.round_points,
      final_result: snapshot.final_result,
      turn_end_time: snapshot.turn_end_time,
      sent: %{seed: seed, versions: snapshot.versions}
    )
    |> push_event("chameleon_state", client)
    |> push_event("set_timer", %{
      end_time: snapshot.turn_end_time && DateTime.to_iso8601(snapshot.turn_end_time)
    })
  end
end
