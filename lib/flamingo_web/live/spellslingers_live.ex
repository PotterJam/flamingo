defmodule FlamingoWeb.SpellslingersLive do
  use FlamingoWeb, :live_view

  alias Flamingo.GameModes.Spellslingers
  alias Flamingo.Rooms
  alias FlamingoWeb.RoomRoute
  alias FlamingoWeb.SpellslingersPlayback, as: Playback

  import FlamingoWeb.SpellslingersComponents

  def mount(%{"room_id" => room_id}, _session, socket) do
    {:ok,
     assign(socket,
       room_id: room_id,
       resume_token: nil,
       viewer_id: nil,
       phase: nil,
       # Whether this page's arena has loaded its art, and who the duel still waits on.
       arena_loaded?: false,
       loading: [],
       participation: :spectator,
       players: %{},
       player_order: [],
       host_id: nil,
       online: %{},
       current_id: nil,
       wind: 0,
       walk_left: 0,
       walk_budget: 0,
       jump_cost: 0,
       units: [],
       locked: %{},
       final_result: nil,
       my_spells: [],
       ammo: %{},
       turn_end_time: nil,
       selected_spell: "firebolt",
       quick_used: false,
       retreat?: false,
       sudden_death?: false,
       # What the HUD and chronicle show while the arena plays the server's timelines,
       # and snapshots that change the turn or end the duel, held until the arena has
       # played what came before them.
       playback: Playback.new(),
       queued: [],
       sent: %{},
       tuning: %{},
       tuned?: false,
       surging?: false,
       dev_tools?: Flamingo.DevTools.allowed?(socket.assigns[:current_scope])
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

  # Boxes floating over the arena share one look: a white card with a hard black edge.
  @hud_box "border-2 border-border bg-paper shadow-[0_3px_0_#111827] rounded-base"

  def render(assigns) do
    assigns =
      assign(assigns,
        can_act?: my_turn?(assigns) and assigns.phase == :arena_aim,
        selected_def: Spellslingers.spell(assigns.selected_spell),
        floating?: floating?(assigns),
        wizards: wizards(assigns),
        tuning?: assigns.dev_tools? and assigns.tuning != %{},
        hud_box: @hud_box,
        # The tour's hints run on your own turn, each clearing once you have done it.
        touring?:
          assigns.participation == :active and my_turn?(assigns) and assigns.phase == :arena_aim
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      background=""
      show_sound_controls={false}
      show_logo={false}
      preload_sounds={false}
    >
      <%!-- The arena is the whole window; everything else floats over it --%>
      <main id="spellslingers-game" class="fixed inset-0 overflow-hidden bg-indigo-950">
        <div id="arena-wrap" phx-hook="SpellCards" class="absolute inset-0">
          <div id="arena-stage" class="absolute inset-0 overflow-hidden [container-type:size]">
            <div id="arena-sky" phx-update="ignore" class="absolute inset-0" />
            <canvas
              id="arena-canvas"
              phx-hook="SpellArena"
              phx-update="ignore"
              width="1000"
              height="500"
              tabindex="0"
              class="absolute inset-0 block size-full cursor-crosshair touch-none outline-none"
              aria-label="Spellslingers arena"
            />
            <%!-- Covers the arena until its art has loaded, so nothing pops in; the
                 SpellArena hook fills the bar and lifts it --%>
            <div
              id="arena-veil"
              phx-update="ignore"
              role="status"
              class="arena-veil absolute inset-0 z-50 grid place-items-center"
            >
              <div class="arena-veil-card w-72 rounded-base border-2 border-border bg-paper px-6 py-5 text-center shadow-[0_4px_0_#111827]">
                <p class="text-xs font-black tracking-[0.3em] text-rose-700 uppercase">
                  Spellslingers
                </p>
                <p class="mt-1 text-lg font-black">Summoning the arena…</p>
                <div class="mt-3 h-3 overflow-hidden rounded-full border-2 border-border bg-white">
                  <div
                    data-veil-fill
                    class="h-full w-[4%] bg-[linear-gradient(90deg,#f472b6,#fb923c)] transition-[width] duration-300 ease-out"
                  >
                  </div>
                </div>
              </div>
            </div>

            <.chronicle_ticker log={@playback.log} players={@players} />
            <.turn_banner
              can_act?={@can_act?}
              current_id={@current_id}
              loading={@loading -- [@viewer_id]}
              retreat?={@retreat?}
              sudden_death?={@sudden_death?}
              participation={@participation}
              phase={@phase}
              players={@players}
              surging?={@surging?}
              turn_end_time={@turn_end_time}
            />
            <.menu hud_box={@hud_box} tuned?={@tuned?} tuning?={@tuning?} />
            <.hud
              can_act?={@can_act?}
              current_id={@current_id}
              floating?={@floating?}
              hud_box={@hud_box}
              jump_cost={@jump_cost}
              online={@online}
              participation={@participation}
              phase={@phase}
              players={@players}
              retreat?={@retreat?}
              selected_def={@selected_def}
              turn_end_time={@turn_end_time}
              walk_left={@walk_left}
              wind={@wind}
              wizards={@wizards}
            />
            <.spell_panel
              ammo={@ammo}
              locked={@locked}
              participation={@participation}
              quick_used={@quick_used}
              selected_spell={@selected_spell}
              my_spells={@my_spells}
            />
            <.help_panel />
            <.drawer
              log={@playback.log}
              players={@players}
              tuned?={@tuned?}
              tuning={@tuning}
              tuning?={@tuning?}
            />

            <.results
              final_result={@final_result}
              host_id={@host_id}
              phase={@phase}
              players={@players}
              viewer_id={@viewer_id}
            />
          </div>

          <%!-- The SpellCards hook writes which spell's pane the panel shows in here --%>
          <style id="arena-spell-info-hot" phx-update="ignore" data-info-hot>
          </style>
        </div>

        <div
          id="arena-tour-anchor"
          phx-hook="ArenaTour"
          data-active={to_string(@touring?)}
          data-walk={@walk_budget}
          data-jump={@jump_cost}
          hidden
        />
      </main>
    </Layouts.app>
    """
  end

  @dirs [-1, 1, "-1", "1"]

  # Dev tuning is only for allowlisted players; everyone else's events are ignored.
  def handle_event("tune", %{"_target" => ["tuning", key], "tuning" => values}, socket)
      when socket.assigns.dev_tools? do
    with {value, ""} <- Float.parse(to_string(values[key])) do
      Rooms.command(socket.assigns.room_id, {:tune, key, value})
    end

    {:noreply, socket}
  end

  def handle_event("reset_tuning", _params, socket) when socket.assigns.dev_tools? do
    Rooms.command(socket.assigns.room_id, :reset_tuning)
    {:noreply, socket}
  end

  # The arena's art is in: the duel need not wait on this page, and the music, held
  # back so it didn't compete with the art, can start.
  def handle_event("arena_loaded", _params, socket) do
    Rooms.command(socket.assigns.room_id, :arena_loaded)
    socket = assign(socket, :arena_loaded?, true)
    {:noreply, push_event(socket, "sync_round_audio", round_audio(socket.assigns.phase, true))}
  end

  def handle_event("select_spell", %{"spell" => spell}, socket) do
    # Quick spells and aimless ones (Flock Stomp) need no aim: picking one casts it.
    quick? = Enum.any?(Spellslingers.spells(), &(&1.id == spell and &1.input == "instant"))

    cond do
      # A spell that is locked or spent can't be picked, even from the keyboard.
      spell not in socket.assigns.my_spells or Map.has_key?(socket.assigns.locked, spell) or
          Map.get(socket.assigns.ammo, spell) == 0 ->
        {:noreply, socket}

      quick? ->
        case Rooms.command(socket.assigns.room_id, {:cast, spell, 0, 0}) do
          # Picked while someone else plays, it waits as the selection for your
          # turn, when Space or a click uses it.
          {:error, :not_your_turn} ->
            {:noreply, select(socket, spell)}

          {:error, reason} ->
            {:noreply,
             socket
             |> put_flash(:error, command_error(reason))
             |> push_event("arena_unlock", %{})}

          _ ->
            {:noreply, socket}
        end

      true ->
        {:noreply, select(socket, spell)}
    end
  end

  # The arena has begun playing a timeline: its health and lines show as it plays here,
  # however late this page got to it.
  def handle_event("timeline_started", %{"id" => id}, socket) when is_integer(id),
    do: {:noreply, play(socket, Playback.start(socket.assigns.playback, id))}

  # The arena showed the board as it is instead (a hidden tab): so does the HUD.
  def handle_event("timeline_skipped", %{"id" => id}, socket) when is_integer(id) do
    playback = Playback.skip(socket.assigns.playback, id)
    {:noreply, socket |> assign(playback: playback) |> release_queued()}
  end

  def handle_event("rise", %{"dir" => dir}, socket) when dir in @dirs do
    Rooms.command(socket.assigns.room_id, {:rise, parse_dir(dir)})
    {:noreply, socket}
  end

  def handle_event("walk", %{"dir" => dir}, socket) when dir in @dirs do
    case Rooms.command(socket.assigns.room_id, {:walk, parse_dir(dir)}) do
      # Too steep to walk: the arena suggests a jump over the wizard's head.
      {:error, :blocked} ->
        {:noreply, push_event(socket, "arena_blocked", %{})}

      {:error, reason} when reason not in [:no_steps_left, :not_your_turn, :settling] ->
        {:noreply, put_flash(socket, :error, command_error(reason))}

      _ ->
        {:noreply, socket}
    end
  end

  def handle_event("jump", %{"kind" => kind, "dir" => dir}, socket)
      when kind in ["high", "long"] and dir in @dirs do
    case Rooms.command(
           socket.assigns.room_id,
           {:jump, String.to_existing_atom(kind), parse_dir(dir)}
         ) do
      {:error, :blocked} ->
        {:noreply, push_event(socket, "arena_blocked", %{jump: true})}

      {:error, reason}
      when reason not in [:no_steps_left, :floating, :not_your_turn, :settling] ->
        {:noreply, put_flash(socket, :error, command_error(reason))}

      _ ->
        {:noreply, socket}
    end
  end

  # The client names the spell it aimed, so a selection change still in flight
  # can't turn a charged throw into a placement or the reverse.
  def handle_event("cast", %{"spell" => spell, "angle" => angle, "power" => power}, socket)
      when is_binary(spell) and is_number(angle) and is_number(power),
      do: send_cast(socket, {:cast, spell, angle, power})

  def handle_event("place", %{"spell" => spell, "x" => x, "y" => y}, socket)
      when is_binary(spell) and is_number(x) and is_number(y),
      do: send_cast(socket, {:place, spell, x, y})

  def handle_event("pass", _params, socket) do
    Rooms.command(socket.assigns.room_id, :pass)
    {:noreply, socket}
  end

  def handle_event("rematch", _params, socket) do
    case Rooms.command(socket.assigns.room_id, :rematch) do
      {:error, reason} -> {:noreply, put_flash(socket, :error, command_error(reason))}
      _ -> {:noreply, socket}
    end
  end

  def handle_event("return_to_lobby", _params, socket) do
    case Rooms.return_to_lobby(socket.assigns.room_id) do
      {:error, reason} -> {:noreply, put_flash(socket, :error, command_error(reason))}
      _ -> {:noreply, socket}
    end
  end

  # Malformed payloads issue no command.
  def handle_event(_event, _params, socket), do: {:noreply, socket}

  defp select(socket, spell),
    do: socket |> assign(:selected_spell, spell) |> push_event("arena_select", %{spell: spell})

  # Keys push numbers; the on-screen buttons send phx-value strings.
  defp parse_dir(dir) when dir in [-1, "-1"], do: -1
  defp parse_dir(_dir), do: 1

  defp send_cast(socket, command) do
    case Rooms.command(socket.assigns.room_id, command) do
      {:error, reason} ->
        {:noreply,
         socket |> put_flash(:error, command_error(reason)) |> push_event("arena_unlock", %{})}

      _ ->
        {:noreply, socket}
    end
  end

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, route_snapshot(socket, snapshot)}

  # A timeline's moment has come: its health or line shows, and once every timeline has
  # played, any turn change or result waiting on them follows.
  def handle_info({:timeline, id, moment}, socket) do
    if Playback.playing?(socket.assigns.playback, id) do
      socket = play(socket, Playback.moment(socket.assigns.playback, id, moment))
      {:noreply, release_queued(socket)}
    else
      {:noreply, socket}
    end
  end

  def handle_info(_message, socket), do: {:noreply, socket}

  defp route_snapshot(socket, snapshot), do: RoomRoute.route(socket, snapshot, &apply_snapshot/2)

  # A snapshot that moves the turn on or ends the duel waits until this page's arena has
  # played the timelines before it, and so does every snapshot after it.
  defp apply_snapshot(socket, snapshot) do
    %{viewer_id: viewer, playback: playback, queued: queued, current_id: current} = socket.assigns

    if viewer != nil and
         (queued != [] or
            (not Playback.idle?(playback) and
               (snapshot.current_id != current or
                  (snapshot.phase == :game_ended and socket.assigns.phase != :game_ended)))),
       do: assign(socket, queued: queued ++ [snapshot]),
       else: show_snapshot(socket, snapshot)
  end

  defp release_queued(%{assigns: %{playback: playback, queued: queued}} = socket) do
    if Playback.idle?(playback) and queued != [] do
      socket = assign(socket, queued: [])
      Enum.reduce(queued, socket, &apply_snapshot(&2, &1))
    else
      socket
    end
  end

  # Takes on what the playback now shows, and sets the timers for its next moments.
  defp play(socket, {playback, timers}) do
    for {ms, {id, moment}} <- timers,
        do: Process.send_after(self(), {:timeline, id, moment}, ms)

    assign(socket, playback: playback)
  end

  defp show_snapshot(socket, snapshot) do
    initial? = is_nil(socket.assigns.viewer_id)
    old_phase = socket.assigns.phase

    # The quick spell used this turn is the current player's; on someone else's
    # turn yours are still ready for your next.
    quick_used =
      Map.get(snapshot, :quick_used, false) and snapshot.current_id == snapshot.viewer_id

    picked = socket.assigns.selected_spell

    selected =
      if Map.has_key?(snapshot.locked, picked) or picked not in snapshot.my_spells or
           Map.get(snapshot.ammo, picked) == 0 or
           (quick_used and match?(%{quick: true}, Spellslingers.spell(picked))),
         do: "firebolt",
         else: picked

    socket =
      assign(socket,
        viewer_id: snapshot.viewer_id,
        phase: snapshot.phase,
        participation: snapshot.participation,
        players: snapshot.players,
        player_order: snapshot.player_order,
        host_id: snapshot.host_id,
        online: snapshot.online,
        current_id: snapshot.current_id,
        loading: snapshot.loading,
        surging?: match?(%{spell: "surge"}, snapshot.timeline),
        retreat?: snapshot.retreat,
        sudden_death?: snapshot.sudden_death,
        wind: snapshot.wind,
        walk_left: snapshot.walk_left,
        walk_budget: snapshot.walk_budget,
        jump_cost: snapshot.jump_cost,
        locked: snapshot.locked,
        quick_used: quick_used,
        final_result: snapshot.final_result,
        my_spells: snapshot.my_spells,
        ammo: snapshot.ammo,
        turn_end_time: Map.get(snapshot, :turn_end_time),
        tuning: snapshot.tuning,
        tuned?: snapshot.tuned?,
        selected_spell: selected
      )

    # A rematch starts a fresh chronicle, with nothing left to play from the last duel.
    socket =
      if old_phase == :game_ended and snapshot.phase != :game_ended,
        do: update(socket, :playback, &Playback.rematch/1),
        else: socket

    # Health and chronicle lines from a new timeline show as it plays, not yet.
    %{playback: playback, units: units} = socket.assigns

    socket =
      socket
      |> play(Playback.take(playback, units, snapshot.timeline, snapshot.log, initial?))
      |> assign(units: snapshot.units)

    socket =
      socket
      |> push_event("arena_state", client_state(snapshot, selected, socket.assigns.sent))
      |> assign(:sent, Map.take(snapshot, [:terrain, :physics]))
      |> push_event("set_timer", %{
        end_time: timer_end(snapshot.phase, Map.get(snapshot, :turn_end_time))
      })

    if initial? or old_phase != snapshot.phase,
      do:
        push_event(
          socket,
          "sync_round_audio",
          round_audio(snapshot.phase, socket.assigns.arena_loaded?)
        ),
      else: socket
  end

  defp round_audio(phase, loaded?),
    do: %{
      music: loaded? and phase in [:arena_loading, :arena_intro, :arena_aim, :arena_resolve],
      track: ~p"/sounds/spellslingers-theme.mp3",
      countdown_end: nil
    }

  # The hook keeps what it already has, so the spell catalog goes out once per
  # mount, and terrain and physics (which dev tuning changes) only on change.
  defp client_state(snapshot, selected, sent) do
    full? = sent == %{}
    static = if full?, do: [:spells], else: []
    changed = for key <- [:terrain, :physics], snapshot[key] != sent[key], do: key

    snapshot
    |> Map.take(
      static ++
        changed ++
        [
          :phase,
          :viewer_id,
          :current_id,
          :player_order,
          :wind,
          :width,
          :height,
          :water_level,
          :units,
          :timeline,
          :participation,
          :crates,
          :my_spells,
          :map_id,
          :quick_used,
          :runes,
          :retreat,
          :bot_aim,
          :walk_left
        ]
    )
    |> Map.put(:selected_spell, selected)
    |> Map.put(:full, full?)
    |> Map.put(
      :players,
      Map.new(snapshot.players, fn {id, p} -> {id, %{name: p.name, color: p.color}} end)
    )
  end

  defp floating?(assigns) do
    Enum.any?(assigns.units, &(&1.id == assigns.viewer_id and Map.get(&1, :float, 0) > 0))
  end

  defp my_turn?(assigns),
    do: assigns.viewer_id != nil and assigns.viewer_id == assigns.current_id

  # Each wizard as the HUD shows it: with the health its timeline has reached.
  defp wizards(assigns) do
    by_id = Map.new(assigns.units, &{&1.id, &1})

    for id <- assigns.player_order,
        wizard = by_id[id],
        do: Playback.shown(assigns.playback, wizard)
  end

  defp command_error(:retreating), do: "You've thrown this turn. Run!"
  defp command_error(:no_ammo), do: "You're out of those. Supply crates bring more."
  defp command_error(:spell_locked), do: "That isn't unlocked yet."
  defp command_error(:not_your_turn), do: "It's not your turn."
  defp command_error(:spectator), do: "You're watching this duel."
  defp command_error(:not_host), do: "Only the host can do that."
  defp command_error(:out_of_range), do: "That's too far away."
  defp command_error(:place_only), do: "Point where it should go."
  defp command_error(:settling), do: "Wait until you land."
  defp command_error(reason), do: "That didn't work (#{reason})."
end
