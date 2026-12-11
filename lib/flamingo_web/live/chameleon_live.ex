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
       phase: nil,
       role: :spectator,
       players: %{},
       host_id: nil,
       round: 0,
       rounds: 0,
       seeker_id: nil,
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
        out?: Enum.any?(assigns.flamingos, &(&1.id == assigns.viewer_id and &1.tagged))
      )

    assigns =
      assign(assigns,
        box: @box,
        phase_label: phase_label(assigns.phase),
        hint: hint(assigns),
        blind?: assigns.role == :seeker and assigns.phase == :hide,
        standings: standings(assigns),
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
          class="absolute inset-0 z-10 grid place-items-center bg-gray-900/80"
        >
          <div
            id="chameleon-shrimp-game"
            phx-hook=".ShrimpSnap"
            phx-update="ignore"
            class={[@box, "w-72 space-y-2 p-3 text-center"]}
          >
            <p class="font-black">Eyes shut. The others are hiding.</p>
            <p class="text-sm text-gray-600">Snap the shrimp while you wait.</p>
            <div data-board class="relative aspect-square rounded-base bg-pink-100">
              <button
                id="chameleon-shrimp"
                type="button"
                aria-label="Snap the shrimp"
                class="absolute grid size-10 cursor-pointer place-items-center rounded-full border-2 border-border bg-pink-400 transition-[left,top] duration-150 motion-reduce:transition-none"
              >
                <.icon name={:shrimp} class="size-5" />
              </button>
            </div>
            <p class="text-sm font-bold">Snapped <span data-score class="tabular-nums">0</span></p>
          </div>
          <script :type={Phoenix.LiveView.ColocatedHook} name=".ShrimpSnap">
            export default {
              mounted() {
                const shrimp = this.el.querySelector("button");
                const score = this.el.querySelector("[data-score]");
                let snapped = 0;
                const hop = () => {
                  clearTimeout(this.timer);
                  shrimp.style.left = `${Math.random() * 84}%`;
                  shrimp.style.top = `${Math.random() * 84}%`;
                  this.timer = setTimeout(hop, Math.max(500, 1100 - snapped * 30));
                };
                shrimp.addEventListener("pointerdown", (e) => {
                  e.preventDefault();
                  snapped += 1;
                  score.textContent = snapped;
                  hop();
                });
                hop();
              },
              destroyed() {
                clearTimeout(this.timer);
              }
            }
          </script>
        </div>

        <div class="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-3">
          <div class={[@box, "pointer-events-auto flex items-center gap-3 px-3 py-1.5 text-sm"]}>
            <span class="font-black">Hide &amp; Seek</span>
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
            <span id="chameleon-role">{role_label(@role)}</span>
            <span id="chameleon-tagged">Tagged {@tagged}/{length(@hiders)}</span>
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

  defp hint(%{phase: :seek, out?: true}),
    do: "You're tagged. Press C to watch through the seeker's eyes."

  defp hint(%{role: :spectator, phase: :seek}),
    do: "You're watching. Press C to watch through the seeker's eyes."

  defp hint(%{role: :spectator, phase: :hide}), do: "You're watching."

  defp hint(%{phase: phase, role: :hider}) when phase in [:hide, :seek],
    do: "Click to look around. WASD move, Space/Shift float, Q/E turn, R/T tilt, F paint."

  defp hint(%{phase: :seek, role: :seeker}),
    do: "Click to aim, click again to fire paint. WASD to walk. Misses and statues cost 3s."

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

  @hex ~r/^#[0-9a-fA-F]{6}\z/
  @poses ~w(stand perch tuck)

  def handle_event(
        "move",
        %{
          "pos" => [x, y, z],
          "yaw" => yaw,
          "pitch" => pitch,
          "pose" => pose,
          "moving" => moving
        },
        socket
      )
      when is_number(x) and is_number(y) and is_number(z) and is_number(yaw) and
             is_number(pitch) and abs(pitch) <= 3.16 and abs(yaw) < 1_000_000 and abs(y) <= 4 and
             pose in @poses and is_boolean(moving) do
    Rooms.draw_event(socket.assigns.room_id, %{
      kind: :move,
      pos: [x, y, z],
      yaw: yaw,
      pitch: pitch,
      pose: pose,
      moving: moving
    })

    {:noreply, socket}
  end

  def handle_event("paint", %{"ops" => ops, "clear" => clear}, socket)
      when is_list(ops) and is_boolean(clear) do
    count = Flamingo.GameModes.Chameleon.face_count()

    parsed =
      for [color, faces] <- ops,
          is_nil(color) or (is_binary(color) and color =~ @hex),
          is_list(faces),
          do: {color, Enum.filter(faces, &(is_integer(&1) and &1 >= 0 and &1 < count))}

    Rooms.draw_event(socket.assigns.room_id, %{kind: :paint, ops: parsed, clear: clear})
    {:noreply, socket}
  end

  def handle_event("tag", %{"target" => target, "point" => [x, y, z] = point}, socket)
      when is_binary(target) and is_number(x) and is_number(y) and is_number(z) and
             abs(x) <= 50 and abs(y) <= 50 and abs(z) <= 50,
      do: {:reply, reply(Rooms.command(socket.assigns.room_id, {:tag, target, point})), socket}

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
  defp reply(_), do: %{result: "error"}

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
      phase: snapshot.phase,
      viewer_id: snapshot.viewer_id,
      role: snapshot.role,
      round: snapshot.round,
      seeker_id: snapshot.seeker_id,
      flamingos: snapshot.flamingos,
      players:
        Map.new(snapshot.players, fn {id, p} -> {id, Map.take(p, [:name, :color, :bot])} end),
      scene: if(seed != sent.seed, do: snapshot.scene),
      skins: Map.take(snapshot.skins, changed),
      versions: snapshot.versions
    }

    socket
    |> assign(
      viewer_id: snapshot.viewer_id,
      phase: snapshot.phase,
      role: snapshot.role,
      players: snapshot.players,
      host_id: snapshot.host_id,
      round: snapshot.round,
      rounds: snapshot.rounds,
      seeker_id: snapshot.seeker_id,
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
