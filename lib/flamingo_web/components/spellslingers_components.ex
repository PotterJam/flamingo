defmodule FlamingoWeb.SpellslingersComponents do
  @moduledoc """
  What floats over the Spellslingers arena: the turn banner, the menu, the HUD, the
  spell tray, the help and results panels, and the chronicle. `SpellslingersLive` keeps
  the state and passes each what it shows.
  """

  use FlamingoWeb, :html

  alias Flamingo.GameModes.Spellslingers
  alias Phoenix.LiveView.JS

  attr :can_act?, :any, required: true
  attr :current_id, :any, required: true
  attr :loading, :list, required: true
  attr :retreat?, :any, required: true
  attr :sudden_death?, :any, required: true
  attr :participation, :any, required: true
  attr :phase, :any, required: true
  attr :players, :any, required: true
  attr :surging?, :any, required: true
  attr :turn_end_time, :any, required: true

  # Whose turn it is slams in at the top when a turn starts, then gets out of the way;
  # its id changes every turn so the animation plays again. Below it, a line for the
  # moments that need saying while spells play out.
  def turn_banner(assigns) do
    ~H"""
    <div
      id="arena-status"
      class="pointer-events-none absolute inset-x-0 top-4 z-20 flex flex-col items-center gap-2"
    >
      <div
        :if={@phase == :arena_aim && @current_id && !@retreat?}
        id={"arena-turn-banner-#{iso_time(@turn_end_time)}"}
        class="arena-banner rounded-base border-2 border-border px-6 py-2 text-2xl font-black text-white shadow-[0_4px_0_#111827] [text-shadow:0_2px_0_#111827]"
        style={"background: #{player_color(@players, @current_id)}"}
      >
        {if @can_act?, do: "Your turn!", else: "#{player_name(@players, @current_id)}'s turn"}
      </div>
      <p
        :if={@phase == :arena_loading and @loading != []}
        id="arena-loading"
        class="rounded-base border-2 border-border bg-paper px-3 py-1 text-sm font-bold"
      >
        Waiting for {Enum.map_join(@loading, " and ", &player_name(@players, &1))} to arrive…
      </p>
      <p
        :if={@phase == :arena_resolve and @surging?}
        id="arena-status-line"
        class="rounded-base border-2 border-border bg-paper px-3 py-1 text-sm font-black"
      >
        Coconut storm! Coconuts are coming down…
      </p>
      <p
        :if={@phase == :arena_aim and @retreat?}
        id="arena-retreat"
        class="arena-banner rounded-base border-2 border-border bg-rose-500 px-4 py-1 text-lg font-black text-white shadow-[0_3px_0_#111827] [text-shadow:0_2px_0_#111827]"
      >
        {if @can_act?, do: "Run for it!", else: "#{player_name(@players, @current_id)} retreats…"}
      </p>
      <p
        :if={@sudden_death? and @phase in [:arena_aim, :arena_resolve]}
        id="arena-sudden-death"
        class="rounded-full border-2 border-border bg-gray-900 px-3 py-0.5 text-xs font-black tracking-widest text-rose-300 uppercase"
      >
        Sudden death
      </p>
      <p
        :if={@participation != :active and @phase not in [:game_ended, nil]}
        id="arena-spectating"
        class="rounded-base border-2 border-border bg-paper px-3 py-1 text-sm font-bold"
      >
        You joined mid-duel, so you're watching this one.
      </p>
    </div>
    """
  end

  attr :hud_box, :string, required: true
  attr :tuned?, :any, required: true
  attr :tuning?, :any, required: true
  attr :test_map?, :boolean, default: false

  # Esc opens this: help, the full chronicle, sound, full screen and the way out.
  def menu(assigns) do
    ~H"""
    <div class="absolute top-3 right-3 z-30 flex items-center gap-2">
      <span
        :if={@tuned?}
        id="arena-tuned"
        class="rounded-full border-2 border-border bg-violet-100 px-2 py-0.5 text-xs font-bold"
        title="Someone changed this game's rules from the dev panel"
      >
        Tuned rules
      </span>
      <button
        type="button"
        id="arena-menu-button"
        phx-click={JS.toggle(to: "#arena-menu", display: "grid")}
        class={[
          @hud_box,
          "flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-sm font-black hover:bg-amber-100"
        ]}
        aria-label="Menu"
      >
        <.icon name={:menu} class="size-4" /> Menu <.key_cap key="Esc" />
      </button>
    </div>
    <nav
      id="arena-menu"
      class={[@hud_box, "absolute top-14 right-3 z-40 hidden w-60 gap-1 p-2 text-sm font-bold"]}
      aria-label="Game menu"
    >
      <button
        type="button"
        id="arena-help-button"
        phx-click={JS.hide(to: "#arena-menu") |> JS.toggle(to: "#arena-help", display: "block")}
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-amber-100"
      >
        <.icon name={:circle_question_mark} class="size-4" />
        <span class="flex-1">How to play</span>
        <.key_cap key="H" />
      </button>
      <button
        type="button"
        id="arena-chronicle-button"
        phx-click={JS.hide(to: "#arena-menu") |> open_drawer("chronicle")}
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-amber-100"
      >
        <.icon name={:scroll_text} class="size-4" /> Chronicle
      </button>
      <button
        :if={@tuning?}
        type="button"
        id="arena-tuning-button"
        phx-click={JS.hide(to: "#arena-menu") |> open_drawer("tuning")}
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-amber-100"
      >
        <.icon name={:sliders_horizontal} class="size-4" /> Dev tuning
      </button>
      <button
        type="button"
        id="arena-aim-mode"
        phx-click={JS.dispatch("arena:aim-mode", to: "#arena-canvas")}
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-amber-100"
        title="Switch how you throw: drag back like a slingshot, hold to charge, or Classic Worms"
      >
        <.icon name={:crosshair} class="size-4" />
        <span class="flex-1">
          <span class="block text-[11px] leading-tight font-semibold text-stone-500">Aiming</span>
          <span id="arena-aim-mode-label" phx-update="ignore">Classic Worms</span>
        </span>
        <.icon name={:arrow_left_right} class="size-4 text-stone-500" />
      </button>
      <button
        type="button"
        id="arena-fullscreen"
        phx-click={JS.dispatch("arena:fullscreen", to: "#arena-canvas")}
        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-amber-100"
      >
        <.icon name={:maximize} class="size-4" />
        <span class="flex-1">Full screen</span>
        <.key_cap key="F" />
      </button>
      <div class="px-2 py-1.5">
        <Layouts.sound_volume class="shrink-0" slider_class="w-36" />
      </div>
      <.link
        :if={@test_map?}
        navigate={~p"/maps"}
        id="arena-back-to-editor"
        class="flex items-center gap-2 rounded-sm border-t-2 border-border px-2 py-1.5 hover:bg-amber-100"
      >
        <.icon name={:map} class="size-4" /> Back to map editor
      </.link>
      <.link
        navigate={~p"/"}
        id="arena-leave"
        class="flex items-center gap-2 rounded-sm border-t-2 border-border px-2 py-1.5 text-rose-700 hover:bg-rose-50"
      >
        <.icon name={:log_out} class="size-4" /> Leave game
      </.link>
    </nav>
    """
  end

  attr :can_act?, :any, required: true
  attr :current_id, :any, required: true
  attr :floating?, :any, required: true
  attr :hud_box, :string, required: true
  attr :jump_cost, :any, required: true
  attr :online, :any, required: true
  attr :participation, :any, required: true
  attr :phase, :any, required: true
  attr :players, :any, required: true
  attr :selected_def, :any, required: true
  attr :retreat?, :boolean, required: true
  attr :turn_end_time, :any, required: true
  attr :walk_left, :any, required: true
  attr :wind, :any, required: true
  attr :wizards, :any, required: true

  # The one strip along the bottom, Worms style: the clock and your spell on the left,
  # everyone's health in the middle, steps and wind on the right. While a spell charges,
  # the spell box becomes the power meter.
  def hud(assigns) do
    ~H"""
    <div
      :if={@phase in [:arena_aim, :arena_resolve]}
      id="arena-hud"
      class="arena-hud-in pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-3"
    >
      <div class="flex min-w-0 flex-1 basis-0 items-end gap-2.5">
        <.starburst_timer
          position_class={
            if(@phase == :arena_aim,
              do: "shrink-0 transition-opacity duration-300",
              else: "shrink-0 opacity-50 transition-opacity duration-300"
            )
          }
          size_class="h-14 w-14"
          text_class="text-base"
          timer_id="arena-timer"
          end_time={timer_end(@phase, @turn_end_time)}
          fill={if @phase == :arena_aim, do: "#fcd34d", else: "#e5e7eb"}
          stroke="#111827"
          stroke_width="7"
        />
        <button
          :if={@participation == :active and @selected_def}
          type="button"
          id="arena-spell-chip"
          phx-click={JS.dispatch("arena:spells", to: "#arena-canvas")}
          class={[
            @hud_box,
            "pointer-events-auto flex h-12 min-w-0 cursor-pointer items-center px-3 text-left hover:bg-amber-50"
          ]}
          title="Your kit (Tab or right-click)"
        >
          <span id="arena-turn" class="flex min-w-0 items-center gap-2">
            <.spell_sprite spell={@selected_def} class="size-9 shrink-0" />
            <span class="min-w-0">
              <span
                id="arena-selected-spell"
                class="block truncate text-[15px] leading-tight font-black"
              >
                {@selected_def.name}
              </span>
              <span class="block truncate text-xs leading-tight font-bold text-gray-600">
                {cond do
                  @retreat? && @can_act? -> "thrown, run for cover"
                  @can_act? -> cast_hint(@selected_def)
                  true -> "waiting for your turn"
                end}
              </span>
            </span>
            <span class="ml-1 hidden shrink-0 sm:inline-flex"><.key_cap key="Tab" /></span>
          </span>
          <span
            id="arena-meter"
            phx-update="ignore"
            class="hidden min-w-0 items-center gap-2.5 text-sm font-black"
          >
            <span data-meter-name class="whitespace-nowrap"></span>
            <span class="relative h-6 w-56 max-w-[30vw] shrink overflow-hidden border-2 border-border bg-paper">
              <i
                data-meter-fill
                class="absolute inset-y-0 left-0 w-0 bg-[linear-gradient(90deg,#22c55e,#facc15_60%,#ef4444)]"
              >
              </i>
              <u class="absolute inset-y-0 left-1/4 w-px bg-black/20"></u>
              <u class="absolute inset-y-0 left-1/2 w-px bg-black/20"></u>
              <u class="absolute inset-y-0 left-3/4 w-px bg-black/20"></u>
              <b
                data-meter-last
                hidden
                class="absolute inset-y-0 w-[3px] bg-gray-900"
                title="Last throw"
              >
              </b>
              <span
                data-meter-text
                class="absolute inset-0 grid place-items-center text-xs font-black"
              >
              </span>
            </span>
          </span>
          <span
            id="arena-thrown"
            phx-update="ignore"
            class="hidden truncate text-sm font-black"
          >
          </span>
        </button>
      </div>

      <ul id="arena-teams" class={[@hud_box, "arena-ov pointer-events-auto grid gap-1 px-3 py-2"]}>
        <li
          :for={wizard <- @wizards}
          id={"wizard-#{wizard.id}"}
          phx-click={JS.dispatch("arena:focus", to: "#arena-canvas", detail: %{id: wizard.id})}
          class={[
            "grid cursor-pointer grid-cols-[0.75rem_7rem_minmax(6rem,12rem)_2rem] items-center gap-2 text-sm font-black",
            (wizard.dead or !Map.get(@online, wizard.id, false)) && "opacity-50"
          ]}
          title={
            if Map.get(@online, wizard.id, false),
              do: "Look at #{player_name(@players, wizard.id)}",
              else: "#{player_name(@players, wizard.id)} is away"
          }
        >
          <span class={[
            "text-xs leading-none",
            wizard.id != @current_id && "invisible"
          ]}>
            ▶
          </span>
          <span
            class={["truncate", wizard.dead && "line-through"]}
            style={"color: #{player_color(@players, wizard.id)}"}
          >
            {player_name(@players, wizard.id)}
          </span>
          <span class="h-3.5 overflow-hidden rounded-full border-2 border-border bg-gray-100">
            <%!-- Scaled rather than resized, so the drop animates without page layout --%>
            <span
              class="block h-full origin-left transition-transform duration-700 ease-out"
              style={"transform: scaleX(#{wizard.hp / wizard.max_hp}); background: #{player_color(@players, wizard.id)}"}
            />
          </span>
          <span class="text-right tabular-nums">{wizard.hp}</span>
        </li>
      </ul>

      <div class="flex min-w-0 flex-1 basis-0 items-end justify-end gap-2.5">
        <div
          :if={@participation == :active}
          id="arena-moves"
          class={[@hud_box, "pointer-events-auto flex h-12 items-center gap-2 px-2.5"]}
        >
          <span
            class="flex items-center gap-1 text-sm font-black"
            title="Steps left this turn (A / D to walk)"
          >
            <.icon name={:footprints} class="size-4" />
            <span id="walk-left-count" class="tabular-nums">{@walk_left}</span>
          </span>
          <%!-- Jumps go the way the wizard faces, which only the arena hook knows --%>
          <div :if={!@floating?} id="jump-controls" class="flex gap-1">
            <button
              :for={
                {kind, key, icon, label} <- [
                  {"high", "W", :chevrons_up, "High jump"},
                  {"long", "S", :redo, "Long jump"}
                ]
              }
              type="button"
              id={"jump-#{kind}"}
              phx-click={JS.dispatch("arena:jump", to: "#arena-canvas", detail: %{kind: kind})}
              disabled={!@can_act? or @walk_left < @jump_cost}
              aria-label={label}
              title={"#{label} (#{key}), the way you face. Costs #{@jump_cost} steps."}
              class="flex h-7 cursor-pointer items-center gap-0.5 border-2 border-border bg-paper px-1.5 text-[11px] font-black hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <.icon name={icon} class="size-3.5" />{key}
            </button>
          </div>
          <div :if={@floating?} id="rise-controls" class="flex gap-1">
            <button
              :for={
                {dir, icon, label} <- [
                  {"1", :arrow_up, "Float up"},
                  {"-1", :arrow_down, "Float down"}
                ]
              }
              type="button"
              id={if dir == "1", do: "rise-up", else: "rise-down"}
              phx-click="rise"
              phx-value-dir={dir}
              disabled={!@can_act? or @walk_left == 0}
              aria-label={label}
              class="grid h-7 w-8 cursor-pointer place-items-center border-2 border-border bg-paper hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <.icon name={icon} class="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            id="arena-pass"
            phx-click="pass"
            disabled={!@can_act?}
            aria-label="Pass turn"
            title="Pass turn"
            class="grid h-7 cursor-pointer place-items-center border-2 border-border bg-paper px-1.5 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <.icon name={:skip_forward} class="size-4" />
          </button>
        </div>
        <div
          id="arena-wind"
          class={[@hud_box, "flex h-12 items-center gap-2 px-3 text-sm font-black"]}
          title="Wind"
        >
          <.icon name={:wind} class="size-5" />
          <div class="relative h-3.5 w-24 overflow-hidden rounded-full border-2 border-border bg-sky-50">
            <div class="absolute inset-y-0 left-1/2 w-0.5 bg-border/40" />
            <div
              class={[
                "absolute inset-y-0 transition-all duration-500",
                if(@wind < 0, do: "bg-sky-500", else: "bg-amber-400")
              ]}
              style={wind_bar_style(@wind)}
            />
          </div>
          <span class="w-10 tabular-nums">
            {cond do
              @wind < 0 -> "← #{abs(@wind)}"
              @wind > 0 -> "#{@wind} →"
              true -> "calm"
            end}
          </span>
        </div>
      </div>
    </div>
    """
  end

  attr :ammo, :map, required: true
  attr :locked, :any, required: true
  attr :participation, :any, required: true
  attr :quick_used, :any, required: true
  attr :selected_spell, :any, required: true
  attr :my_spells, :list, required: true, doc: "the spells carried, in hotkey order"

  # Tab or right-click slides in every spell you carry, Worms style: a paper tray of
  # wells, a colour stripe under each way of casting, and under the tray the pointed-at
  # spell's name, numbers and traits (the SpellCards hook); away from the tray it shows
  # the selected spell. Picking one closes it; the number keys still pick directly.
  def spell_panel(assigns) do
    spell_rows = spell_rows(assigns.my_spells)
    spells = for {_label, _color, row} <- spell_rows, {spell, _index} <- row, do: spell

    shown =
      if Enum.any?(spells, &(&1.id == assigns.selected_spell)),
        do: assigns.selected_spell,
        else: List.first(Enum.map(spells, & &1.id))

    assigns = assign(assigns, spell_rows: spell_rows, spells: spells, shown: shown)

    ~H"""
    <div
      :if={@participation == :active}
      id="arena-spells"
      class="kit-panel absolute top-1/2 right-4 z-30 hidden -translate-y-1/2"
    >
      <div class="absolute -top-6 right-4 flex h-6 items-center gap-1.5 rounded-t-[9px] bg-gray-800 pr-1.5 pl-2.5 text-[11px] font-black tracking-[0.16em] text-amber-200">
        KIT
        <span class="inline-grid h-4 min-w-4 place-items-center rounded-[3px] bg-amber-200 px-1 text-[9.5px] tracking-normal text-gray-900">
          Tab
        </span>
      </div>
      <div class="kit-tray bg-paper grid gap-2 p-2.5">
        <div class="flex w-[332px] flex-wrap gap-x-1 gap-y-[9px]">
          <div
            :for={{label, color, spells} <- @spell_rows}
            class="flex max-w-full flex-col gap-[3px]"
            title={label}
          >
            <div class="flex flex-wrap gap-1">
              <button
                :for={{spell, index} <- spells}
                type="button"
                id={"spell-#{spell.id}"}
                phx-click={
                  JS.push("select_spell", value: %{spell: spell.id}) |> JS.hide(to: "#arena-spells")
                }
                data-card={spell.id}
                data-grand={spell.grand}
                aria-label={spell.name}
                aria-pressed={to_string(@selected_spell == spell.id)}
                disabled={
                  Map.has_key?(@locked, spell.id) or (spell.quick and @quick_used) or
                    Map.get(@ammo, spell.id) == 0
                }
                style={"animation-delay: #{index * 14}ms"}
                class="kit-slot relative grid size-[52px] cursor-pointer touch-none place-items-center rounded-[10px] p-0 select-none disabled:cursor-not-allowed"
              >
                <span class="absolute top-0.5 left-[5px] text-[9px] font-black text-gray-500">
                  {key_label(index)}
                </span>
                <.spell_sprite spell={spell} class="kit-sprite size-[42px]" />
                <span
                  :if={Map.has_key?(@locked, spell.id)}
                  class="absolute inset-x-[3px] bottom-[3px] flex h-4 items-center justify-center gap-0.5 rounded-[6px] bg-gray-900/80 text-[10.5px] font-black text-amber-300"
                  title={"Unlocks in #{Map.get(@locked, spell.id)} of your turns"}
                >
                  <.icon name={:lock} class="size-2.5" />
                  {Map.get(@locked, spell.id)}
                </span>
                <span
                  :if={!Map.has_key?(@locked, spell.id)}
                  class={[
                    "absolute right-[3px] bottom-[3px] grid h-[15px] min-w-4 place-items-center rounded-[6px] px-[3px] text-[10px] leading-none font-black",
                    if(Map.get(@ammo, spell.id) == 0,
                      do: "bg-gray-400 text-gray-900",
                      else: "bg-gray-900/80 text-white"
                    )
                  ]}
                  title={
                    if Map.has_key?(@ammo, spell.id),
                      do: "#{Map.get(@ammo, spell.id)} left",
                      else: "Unlimited"
                  }
                >
                  {Map.get(@ammo, spell.id, "∞")}
                </span>
              </button>
            </div>
            <i class="h-[3px] rounded-full opacity-85" style={"background: #{color}"}></i>
          </div>
        </div>
        <%!-- Every pane sits in the same grid cell, so the tray is always as tall as the
             tallest one and pointing along it never resizes or shifts it --%>
        <div id="arena-spell-info" class="grid w-[332px] grid-cols-1">
          <.spell_info
            :for={spell <- @spells}
            spell={spell}
            shown?={spell.id == @shown}
            ammo={@ammo}
            locked={@locked}
          />
        </div>
      </div>
    </div>
    """
  end

  @sprite_count Enum.max(Enum.map(Spellslingers.spells(), & &1.sprite)) + 1

  attr :spell, :map, required: true
  attr :class, :any, default: nil

  def spell_sprite(%{spell: %{icon: icon}} = assigns) when is_binary(icon) do
    ~H"""
    <span
      class={["block bg-contain bg-center bg-no-repeat", @class]}
      style={"background-image: url(#{@spell.icon})"}
      aria-hidden="true"
    />
    """
  end

  def spell_sprite(assigns) do
    assigns = assign(assigns, :count, @sprite_count)

    ~H"""
    <span
      class={["block bg-no-repeat", @class]}
      style={"background-image: url(/images/spellslingers/spells.webp); background-size: #{@count * 100}% 100%; background-position: #{@spell.sprite * 100 / (@count - 1)}% 0"}
      aria-hidden="true"
    />
    """
  end

  # How to play: three painted scenes, one per thing you do on a turn, with the keys
  # for each under it.
  def help_panel(assigns) do
    ~H"""
    <div
      id="arena-help"
      class="absolute top-1/2 left-1/2 z-50 hidden max-h-[calc(100vh-2rem)] w-[min(860px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border-2 border-border bg-paper shadow-rounded"
    >
      <div class="flex items-center justify-between border-b-2 border-border py-1.5 pr-2 pl-3">
        <h2 class="text-[13px] font-black tracking-wide uppercase">How to play</h2>
        <button
          type="button"
          phx-click={JS.hide(to: "#arena-help")}
          class="grid size-7 cursor-pointer place-items-center hover:bg-amber-100"
          aria-label="Close"
        >
          <.icon name={:x} class="size-4" />
        </button>
      </div>
      <div class="grid grid-cols-3 divide-x-2 divide-border">
        <.help_step n={1} image="help-move" title="Move">
          <span class="inline-flex items-center gap-1">
            <.key_cap key="A" /><.key_cap key="D" /> walk
          </span>
          <span class="inline-flex items-center gap-1">
            <.key_cap key="W" /> high jump <.key_cap key="S" /> long jump
          </span>
          <span>Cross gaps with Take Flight, or Migrate to anywhere.</span>
        </.help_step>
        <.help_step n={2} image="help-throw" title="Throw">
          <span>
            Swing the crosshair with the mouse, fine-tune with
            <.key_cap key="↑" /><.key_cap key="↓" />.
            Hold <.key_cap key="Space" />
            or the mouse to fire: the longer, the harder, and a full bar fires itself.
          </span>
          <span>
            Menu → Aiming switches to a slingshot drag or a charge with a dotted arc.
          </span>
          <span>Wind bends what you throw.</span>
          <span class="inline-flex items-center gap-1">
            <.key_cap key="Esc" /> or right-click cancels a charge
          </span>
        </.help_step>
        <.help_step n={3} image="help-win" title="Blast them off">
          <span>Blow the ground out from under them. The sea takes anyone who falls in.</span>
          <span>After you throw you have 4 seconds to run for cover.</span>
        </.help_step>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t-2 border-border bg-amber-50 px-3 py-2 text-[13px] font-bold">
        <span class="inline-flex items-center gap-1.5">
          <.key_cap key="Tab" /> or right-click: kit
        </span>
        <span class="inline-flex items-center gap-1.5">
          <.key_cap key="1" />…<.key_cap key="-" /> pick a spell
        </span>
        <span>Scroll to zoom, right-drag to look around</span>
        <span class="inline-flex items-center gap-1.5"><.key_cap key="F" /> full screen</span>
        <span class="inline-flex items-center gap-1.5"><.key_cap key="Esc" /> menu</span>
        <span class="inline-flex items-center gap-1.5"><.key_cap key="H" /> help</span>
      </div>
    </div>
    """
  end

  attr :n, :integer, required: true
  attr :image, :string, required: true
  attr :title, :string, required: true
  slot :inner_block, required: true

  defp help_step(assigns) do
    ~H"""
    <div>
      <img
        src={"/images/spellslingers/guide/#{@image}.webp"}
        alt=""
        loading="lazy"
        width="640"
        height="400"
        class="block aspect-[16/10] w-full border-b-2 border-border object-cover"
      />
      <div class="grid gap-1.5 px-3 py-2.5 text-[13px] leading-snug font-semibold text-gray-700">
        <h3 class="flex items-center gap-2 text-base font-black text-gray-900">
          <span class="grid size-6 place-items-center rounded-full bg-gray-900 text-xs text-white">
            {@n}
          </span>
          {@title}
        </h3>
        {render_slot(@inner_block)}
      </div>
    </div>
    """
  end

  attr :key, :string, required: true

  defp key_cap(assigns) do
    ~H"""
    <span class="inline-grid h-6 min-w-6 place-items-center border-2 border-b-4 border-border bg-paper px-1 text-xs font-black">
      {@key}
    </span>
    """
  end

  attr :final_result, :any, required: true
  attr :host_id, :any, required: true
  attr :phase, :any, required: true
  attr :players, :any, required: true
  attr :viewer_id, :any, required: true
  attr :test_map?, :boolean, default: false

  def results(assigns) do
    ~H"""
    <div
      :if={@phase == :game_ended && @final_result}
      id="arena-results"
      class="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <.card class="w-full max-w-md bg-paper p-6 text-center">
        <.icon name={:trophy} class="mx-auto size-10 text-amber-500" />
        <h2 class="mt-2 text-2xl font-black tracking-wide uppercase">
          {if @final_result.winner_id,
            do: "#{player_name(@players, @final_result.winner_id)} wins!",
            else: "Everyone fell!"}
        </h2>
        <ol class="mt-4 space-y-2 text-left">
          <li
            :for={row <- @final_result.standings}
            id={"standing-#{row.id}"}
            class="flex items-center gap-3 rounded-base border-2 border-border px-3 py-2"
          >
            <span class="w-6 font-black">{row.place}.</span>
            <.flamingo_avatar
              avatar={get_in(@players, [row.id, :avatar]) || %{}}
              class="size-8"
              label=""
            />
            <span class="flex-1 truncate font-bold">{player_name(@players, row.id)}</span>
            <span class="text-xs text-gray-600">{row.damage} dmg dealt</span>
          </li>
        </ol>
        <div :if={@viewer_id == @host_id} class="mt-5 flex justify-center gap-2">
          <.button id="arena-rematch" class="inline-flex items-center gap-2" phx-click="rematch">
            <.icon name={:rotate_ccw} class="size-4" /> Rematch
          </.button>
          <.button
            :if={@test_map?}
            id="arena-back-to-editor-results"
            variant="neutral"
            navigate={~p"/maps"}
          >
            Back to map editor
          </.button>
          <.button
            :if={!@test_map?}
            id="arena-return-to-lobby"
            variant="neutral"
            phx-click="return_to_lobby"
          >
            Back to lobby
          </.button>
        </div>
        <p :if={@viewer_id != @host_id} class="mt-5 text-sm text-gray-600">
          Waiting for the host to call a rematch or head back to the lobby…
        </p>
      </.card>
    </div>
    """
  end

  attr :log, :list, required: true
  attr :players, :any, required: true

  # The newest few chronicle lines, top left. Each drifts in and
  # fades out on its own; hovering holds them and offers the full log.
  def chronicle_ticker(assigns) do
    ~H"""
    <div
      id="arena-ticker"
      class="arena-ov group/ticker pointer-events-none absolute top-3 left-3 z-20 grid w-[360px] max-w-[40vw] justify-items-start gap-0.5 [&>*]:pointer-events-auto"
    >
      <p
        :for={entry <- Enum.take(@log, 4)}
        id={"event-#{entry.seq}"}
        class="arena-feed-line rounded-sm bg-paper px-1.5 text-[13px] font-extrabold text-gray-900"
        phx-no-format
      ><span :for={{text, color} <- paint(entry.text, @players)} style={color && "color: #{color}"}>{text}</span></p>
      <button
        type="button"
        id="arena-full-chronicle"
        phx-click={open_drawer("chronicle")}
        class="arena-outline cursor-pointer text-[11px] font-extrabold text-gray-700 underline opacity-0 transition-opacity group-hover/ticker:opacity-100 focus-visible:opacity-100"
      >
        Full chronicle
      </button>
    </div>
    """
  end

  attr :log, :list, required: true
  attr :players, :any, required: true
  attr :tuned?, :any, required: true
  attr :tuning, :any, required: true
  attr :tuning?, :any, required: true

  def drawer(assigns) do
    ~H"""
    <div
      id="arena-drawer"
      class="absolute top-16 right-3 bottom-24 z-30 hidden w-[300px] flex-col gap-2 border-2 border-border bg-paper p-2.5 shadow-rounded"
    >
      <div class="flex items-center justify-between">
        <div class="flex gap-1">
          <button
            type="button"
            id="drawer-tab-chronicle"
            phx-click={drawer_tab("chronicle")}
            class="flex cursor-pointer items-center gap-1 border-2 border-border bg-amber-300 px-2.5 py-0.5 text-xs font-black"
          >
            <.icon name={:scroll_text} class="size-3.5" /> Chronicle
          </button>
          <button
            :if={@tuning?}
            type="button"
            id="drawer-tab-tuning"
            phx-click={drawer_tab("tuning")}
            class="flex cursor-pointer items-center gap-1 border-2 border-border bg-paper px-2.5 py-0.5 text-xs font-black"
          >
            <.icon name={:sliders_horizontal} class="size-3.5" /> Tuning
          </button>
        </div>
        <button
          type="button"
          phx-click={JS.hide(to: "#arena-drawer")}
          class="grid size-7 cursor-pointer place-items-center hover:bg-amber-100"
          aria-label="Close"
        >
          <.icon name={:x} class="size-4" />
        </button>
      </div>
      <ol id="arena-events" class="grid min-h-0 content-start gap-1.5 overflow-y-auto text-[13px]">
        <li
          :for={{entry, index} <- Enum.with_index(@log)}
          id={"log-#{entry.seq}"}
          class={if(index == 0, do: "font-extrabold", else: "text-gray-600")}
        >
          {entry.text}
        </li>
      </ol>
      <div :if={@tuning?} id="arena-dev-panel" class="hidden min-h-0 overflow-y-auto">
        <form id="arena-tuning-form" phx-change="tune" class="space-y-1.5">
          <label
            :for={rule <- Spellslingers.tuning()}
            class="flex items-center justify-between gap-2 text-xs"
          >
            <span>{rule.label}</span>
            <input
              type="number"
              name={"tuning[#{rule.key}]"}
              value={@tuning[rule.key]}
              min={rule.min}
              max={rule.max}
              step={rule.step}
              phx-debounce="400"
              class="w-20 rounded-base border-2 border-border bg-paper px-1.5 py-0.5 text-right tabular-nums"
            />
          </label>
        </form>
        <.button
          size="sm"
          variant="ghost"
          class="mt-2"
          id="arena-reset-tuning"
          phx-click="reset_tuning"
          disabled={!@tuned?}
        >
          Restore normal rules
        </.button>
      </div>
    </div>
    """
  end

  defp open_drawer(js \\ %JS{}, tab),
    do: js |> drawer_tab(tab) |> JS.show(to: "#arena-drawer", display: "flex")

  defp drawer_tab(js \\ %JS{}, tab) do
    {shown, hidden} =
      if tab == "tuning",
        do: {"#arena-dev-panel", "#arena-events"},
        else: {"#arena-events", "#arena-dev-panel"}

    js
    |> JS.show(to: shown, display: "grid")
    |> JS.hide(to: hidden)
    |> JS.remove_class("bg-amber-300", to: "#arena-drawer [id^=drawer-tab-]")
    |> JS.add_class("bg-paper", to: "#arena-drawer [id^=drawer-tab-]")
    |> JS.remove_class("bg-paper", to: "#drawer-tab-#{tab}")
    |> JS.add_class("bg-amber-300", to: "#drawer-tab-#{tab}")
  end

  # The tray's groups, each with the colour of its stripe and its spells' cast chips.
  @kit_groups [
    thrown: {"Thrown", "#fcd34d"},
    straight: {"Straight", "#93c5fd"},
    placed: {"Placed", "#86efac"},
    instant: {"Instant", "#f9a8d4"},
    grand: {"Big ones", "#fbbf24"}
  ]

  @how %{
    "charge" => {:gauge, "Set power, let go to throw"},
    "beam" => {:mouse_pointer_click, "Click to fire"},
    "place" => {:crosshair, "Click a spot"},
    "instant" => {:zap, "Instant, turn goes on"}
  }

  # The biggest damage, area and knockback of any spell, so pips read out of five.
  @maxima Map.new([:damage, :radius, :knock], fn key ->
            {key, Spellslingers.spells() |> Enum.map(&Map.fetch!(&1, key)) |> Enum.max()}
          end)

  @meters [
    {"Power", :flame, :damage},
    {"Area", :target, :radius},
    {"Push", :arrow_up_right, :knock}
  ]

  # What sets each spell apart, as a worded tag that explains itself on hover. Each
  # family has a colour: what it does on a hit, how it aims, the land, moving, big ones.
  @trait_families %{
    hit: "#fb923c",
    aim: "#93c5fd",
    land: "#d6a36b",
    move: "#f9a8d4",
    big: "#fbbf24"
  }

  @traits %{
    wind: {:wind, "Rides the wind", "Wind bends it all the way.", :aim},
    light_wind: {:wind_arrow_down, "Shrugs off wind", "Wind barely moves it.", :aim},
    straight:
      {:mouse_pointer_click, "Dead straight", "No gravity, no wind: goes where you point.", :aim},
    anywhere:
      {:map_pin, "Anywhere", "Reaches any spot on the map, no line of sight needed.", :aim},
    short: {:ruler, "Short reach", "Only reaches so far.", :aim},
    bounces: {:redo_2, "Bounces", "Rolls and bounces before it goes off.", :hit},
    scatters: {:split, "Scatters", "Splits into several smaller blasts.", :hit},
    homing: {:radar, "Homing", "Turns towards the nearest enemy as it falls.", :hit},
    walks: {:footprints, "Walks", "Lands and scuttles on until it meets a flamingo.", :hit},
    pulls: {:magnet, "Pulls", "Drags the first flamingo hit over to you.", :hit},
    trap: {:timer, "Trap", "Waits, then goes off when your turn ends.", :hit},
    digs: {:shovel, "Digs", "Cuts through the land.", :land},
    builds: {:brick_wall, "Builds", "Makes new ground: bridges, roofs, cover.", :land},
    moves: {:bird, "Moves you", "Gets you somewhere else on the map.", :move},
    keeps_turn:
      {:fast_forward, "Keeps your turn", "You can still walk and throw after it.", :move},
    big: {:crown, "Big one", "Grand spell: title card, darkened sky, huge payoff.", :big},
    whole_map: {:globe, "Whole map", "Hits every part of the island at once.", :big},
    spares_you: {:shield, "Spares you", "Hurts everyone except you.", :big}
  }

  def trait_labels, do: for({key, {_, label, _, _}} <- @traits, do: {key, label}) |> Enum.sort()

  attr :spell, :map, required: true
  attr :shown?, :boolean, required: true
  attr :ammo, :map, required: true
  attr :locked, :map, required: true

  # A spell's pane under the tray: its name, how it casts, ammo or lock, three meters
  # and its trait tags. Every pane is rendered; the selected one shows unless the hook
  # says otherwise.
  defp spell_info(assigns) do
    # Aimless spells (Flock Stomp) cast on picking, like quick ones, but end the turn.
    {how_icon, how_text} =
      if assigns.spell.input == "instant" and not assigns.spell.quick,
        do: {:zap, "Goes off on picking"},
        else: Map.fetch!(@how, assigns.spell.input)

    {_label, color} = Keyword.fetch!(@kit_groups, kit_group(assigns.spell))

    meters =
      for {label, icon, key} <- @meters,
          do: {label, icon, pips(Map.fetch!(assigns.spell, key), @maxima[key])}

    traits =
      for key <- assigns.spell.traits do
        {icon, label, text, family} = Map.fetch!(@traits, key)
        {icon, label, text, Map.fetch!(@trait_families, family)}
      end

    assigns =
      assign(assigns,
        how_icon: how_icon,
        how_text: how_text,
        color: color,
        meters: meters,
        traits: traits,
        locked_for: Map.get(assigns.locked, assigns.spell.id)
      )

    ~H"""
    <div
      data-info={@spell.id}
      class={[
        "spell-card-pop grid grid-cols-1 gap-2 [grid-area:1/1]",
        if(@shown?, do: "visible", else: "invisible")
      ]}
    >
      <div class="flex min-h-9 flex-wrap items-center gap-1.5 rounded-[9px] bg-gray-900/90 py-1 pr-1.5 pl-2.5 text-white">
        <b class={[
          "min-w-0 truncate text-[15px] font-black",
          if(String.length(@spell.name) > 16, do: "basis-full", else: "mr-auto")
        ]}>
          {@spell.name}
        </b>
        <span
          class="inline-flex h-[21px] shrink-0 items-center gap-1 rounded-full px-2 text-[10.5px] font-black whitespace-nowrap text-gray-900"
          style={"background: #{@color}"}
        >
          <.icon name={@how_icon} class="size-3" /> {@how_text}
        </span>
        <span
          :if={@locked_for}
          title={"Unlocks in #{@locked_for} of your turns"}
          class="inline-flex h-[21px] shrink-0 items-center gap-1 rounded-full bg-gray-950 px-2 text-[10.5px] font-black whitespace-nowrap text-amber-300"
        >
          <.icon name={:lock} class="size-3" />
          {@locked_for}
        </span>
        <span
          :if={!@locked_for}
          class="inline-flex h-[21px] shrink-0 items-center gap-1 rounded-full bg-[#fffaf0] px-2 text-[10.5px] font-black whitespace-nowrap text-gray-900"
        >
          <.icon name={:package} class="size-3" /> {Map.get(@ammo, @spell.id, "∞")}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-x-2 px-0.5">
        <span
          :for={{label, icon, pips} <- @meters}
          class={[
            "flex items-center gap-1 text-[9.5px] font-black uppercase",
            !pips && "opacity-30"
          ]}
        >
          <.icon name={icon} class="size-3 shrink-0" /> {label}
          <span class="ml-auto flex gap-0.5">
            <i
              :for={i <- 1..5}
              class={[
                "h-2 w-[7px] rounded-[2px]",
                if(pips && i <= pips, do: "bg-gray-900", else: "bg-gray-900/15")
              ]}
            >
            </i>
          </span>
        </span>
      </div>
      <div class="flex flex-wrap gap-1">
        <span
          :for={{icon, label, text, color} <- @traits}
          class="kit-trait relative inline-flex h-[23px] cursor-help items-center gap-1 rounded-full bg-[#fffaf0]/85 pr-2.5 pl-2 text-[11px] font-black whitespace-nowrap shadow-[0_1px_0_rgb(80_45_15/0.25)] hover:bg-white"
        >
          <span class="contents" style={"color: #{color}"}>
            <.icon name={icon} class="size-3.5" />
          </span>
          {label}
          <span class="kit-tip pointer-events-none absolute top-full left-0 z-10 mt-2 w-52 rounded-[9px] bg-gray-900 px-2.5 py-1.5 text-[11.5px] leading-snug font-medium whitespace-normal text-gray-200 shadow-[0_8px_18px_rgb(0_0_0/0.3)]">
            <b
              class="mb-0.5 flex items-center gap-1 text-[12.5px] font-black"
              style={"color: #{color}"}
            >
              <.icon name={icon} class="size-3.5" /> {label}
            </b>
            {text}
          </span>
        </span>
      </div>
    </div>
    """
  end

  defp pips(value, _max) when value in [0, nil], do: nil
  defp pips(value, max), do: value |> Kernel./(max) |> Kernel.*(5) |> round() |> max(1) |> min(5)

  # The turn banner's reminder of how the selected spell is cast.
  defp cast_hint(%{input: "charge"}), do: "set the power, then let go"
  defp cast_hint(%{input: "beam"}), do: "click to fire"
  defp cast_hint(%{input: "place"}), do: "click a spot"
  defp cast_hint(_spell), do: "click to use"

  # Splits a chronicle line so each wizard's name can take their colour.
  defp paint(text, players) do
    names =
      players
      |> Map.values()
      |> Enum.map(& &1.name)
      |> Enum.reject(&(&1 in [nil, ""]))
      |> Enum.sort_by(&(-String.length(&1)))

    colors = Map.new(players, fn {_id, p} -> {p.name, p.color} end)

    case names do
      [] ->
        [{text, nil}]

      _ ->
        pattern = names |> Enum.map(&Regex.escape/1) |> Enum.join("|") |> Regex.compile!()

        pattern
        |> Regex.split(text, include_captures: true, trim: true)
        |> Enum.map(&{&1, Map.get(colors, &1)})
    end
  end

  defp key_label(index) when index <= 9, do: Integer.to_string(index)
  defp key_label(10), do: "0"
  defp key_label(11), do: "-"
  defp key_label(_), do: ""

  defp kit_group(%{grand: true}), do: :grand
  defp kit_group(%{input: "charge"}), do: :thrown
  defp kit_group(%{input: "beam"}), do: :straight
  defp kit_group(%{input: "place"}), do: :placed
  defp kit_group(_spell), do: :instant

  # Spells in hotkey order, one group per way of casting and one for the big ones.
  defp spell_rows(spells) do
    spells = Enum.with_index(spells, 1)

    for {group, {label, color}} <- @kit_groups,
        row = Enum.filter(spells, fn {spell, _} -> kit_group(spell) == group end),
        row != [],
        do: {label, color, row}
  end

  defp player_name(players, id), do: get_in(players, [id, :name]) || "Someone"
  defp player_color(players, id), do: get_in(players, [id, :color]) || "#9ca3af"

  defp wind_bar_style(wind) do
    width = abs(wind) * 5

    if wind < 0,
      do: "right: 50%; width: #{width}%",
      else: "left: 50%; width: #{width}%"
  end

  # Only aiming has a countdown players should watch.
  defp counting_down?(phase), do: phase == :arena_aim

  @doc "When the turn's countdown ends, as the timer hook reads it, or nil outside aiming."
  def timer_end(phase, end_time),
    do: if(counting_down?(phase), do: iso_time(end_time))

  defp iso_time(%DateTime{} = value), do: DateTime.to_iso8601(value)
  defp iso_time(_), do: nil
end
