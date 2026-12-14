defmodule FlamingoWeb.Layouts do
  use FlamingoWeb, :html

  embed_templates "layouts/*"

  @snowflakes (
                :rand.seed(:exsss, {12, 25, 2026})
                count = 50

                for i <- 1..count do
                  depth = :rand.uniform()
                  size = 10 + depth * 13
                  fall = 22 - depth * 11 + :rand.uniform() * 4
                  x = (i - :rand.uniform()) * 100 / count

                  "--x: #{Float.round(x, 2)}%; " <>
                    "--size: #{Float.round(size, 2)}px; " <>
                    "--fall: #{Float.round(fall, 2)}s; " <>
                    "--delay: #{Float.round(-:rand.uniform() * fall, 2)}s; " <>
                    "--sway: #{Float.round(2 + :rand.uniform() * 3, 2)}s; " <>
                    "--drift: #{Float.round(10 + :rand.uniform() * 25, 2)}px; " <>
                    "--opacity: #{Float.round(0.5 + depth * 0.3, 2)}"
                end
              )

  def snowfall(assigns) do
    assigns = assign(assigns, :flakes, @snowflakes)

    ~H"""
    <div id="snowfall" class="snowfall" aria-hidden="true">
      <span :for={flake <- @flakes} class="snowflake" style={flake}></span>
    </div>
    """
  end

  @fairy_lights (
                  :rand.seed(:exsss, {12, 24, 2026})

                  colors = ~w(#ef4444 #22c55e #facc15 #38bdf8 #ec4899)

                  for i <- 0..59 do
                    "--bulb: #{Enum.at(colors, rem(i, 5))}; " <>
                      "--tilt: #{if rem(i, 2) == 0, do: "", else: "-"}#{Float.round(4 + :rand.uniform() * 8, 1)}deg; " <>
                      "--twinkle: #{Float.round(1.6 + :rand.uniform() * 2.4, 2)}s; " <>
                      "--delay: #{Float.round(-:rand.uniform() * 4, 2)}s"
                  end
                )

  def fairy_lights(assigns) do
    assigns = assign(assigns, :bulbs, @fairy_lights)

    ~H"""
    <div id="fairy-lights" class="fairy-lights" aria-hidden="true">
      <span :for={bulb <- @bulbs} class="fairy-light" style={bulb}></span>
    </div>
    """
  end

  attr :current_scope, :map, required: true

  def account_menu(assigns) do
    ~H"""
    <.button
      :if={!@current_scope}
      id="account-log-in"
      navigate={~p"/users/log-in"}
      variant="default"
      rounded
      class="absolute right-4 top-4 z-40 font-bold"
    >
      Sign in
    </.button>
    <div
      :if={@current_scope}
      id="account-menu"
      role="navigation"
      aria-label="Account"
      class="absolute right-4 top-4 z-40 flex max-w-[calc(100%-2rem)] items-center gap-1 rounded-full border-2 border-border bg-white p-1 pl-4 text-sm shadow-shadow"
    >
      <span class="min-w-0 truncate font-semibold" title={@current_scope.user.email}>
        {@current_scope.user.email}
      </span>
      <.button
        id="account-settings"
        navigate={~p"/users/settings"}
        variant="ghost"
        size="sm"
        rounded
        class="inline-flex shrink-0 items-center justify-center"
        aria-label="Account settings"
        title="Account settings"
      >
        <.icon name={:settings} class="size-5" />
      </.button>
    </div>
    """
  end

  attr :current_scope, :map, default: nil
  attr :settings, :boolean, default: false
  slot :inner_block, required: true

  def account_panel(assigns) do
    ~H"""
    <div class={[
      "mx-auto flex min-h-screen flex-col justify-center gap-5 px-4 pt-28 pb-12",
      if(@settings, do: "max-w-3xl", else: "max-w-lg")
    ]}>
      <.button
        id="account-back"
        navigate={~p"/"}
        variant="neutral"
        class="inline-flex items-center gap-2 self-start font-bold"
      >
        <.icon name={:arrow_left} class="size-4" /> Home
      </.button>
      <.card class={[
        "space-y-6 bg-white",
        if(@settings, do: "p-4 sm:p-5", else: "p-6 sm:p-8")
      ]}>
        {render_slot(@inner_block)}
      </.card>
    </div>
    """
  end

  attr :flash, :map, required: true
  attr :current_scope, :map, default: nil
  attr :background, :any, default: "grid-background"
  attr :show_sound_controls, :boolean, default: true
  attr :show_logo, :boolean, default: true
  # Screens that play none of the shared sounds leave them unfetched until one plays,
  # so they don't compete with what the screen does need.
  attr :preload_sounds, :boolean, default: true
  attr :changelog, :boolean, default: false
  slot :inner_block, required: true

  def app(assigns) do
    ~H"""
    <.link
      :if={@show_logo}
      navigate={~p"/"}
      aria-label="Flamingo home"
      class="fixed top-4 left-4 z-30 transition-transform hover:-rotate-1 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      <.logo />
    </.link>
    <main class={[@background, "min-h-screen"]}>
      {render_slot(@inner_block)}
    </main>
    <FlamingoWeb.Changelog.feed :if={@changelog} />
    <.flash_group flash={@flash} />
    <div
      id="sound-manager"
      phx-hook="SoundManager"
      phx-update="ignore"
      data-preload={to_string(@preload_sounds)}
    >
    </div>
    <.sound_volume :if={@show_sound_controls} />
    """
  end

  attr :class, :any,
    default:
      "fixed bottom-4 left-4 z-50 rounded-full border-2 border-border bg-white px-4 py-2 shadow-shadow"

  attr :slider_class, :any, default: "w-28"
  attr :variant, :atom, values: [:icon, :label], default: :icon

  @doc """
  The mute button and volume slider. Pages with their own toolbar, such as the
  Spellslingers arena, hide the floating one and place this in the toolbar instead.
  """
  def sound_volume(assigns) do
    ~H"""
    <div
      id="sound-volume-control"
      phx-hook=".SoundVolume"
      phx-update="ignore"
      class={@class}
    >
      <div class="flex items-center gap-2">
        <button
          :if={@variant == :icon}
          type="button"
          id="sound-volume-button"
          aria-label="Toggle sound mute"
          class="flex size-5 shrink-0 cursor-pointer items-center justify-center text-foreground"
        >
          <span class="sr-only">Toggle sound mute</span>
          <span
            id="sound-volume-icon"
            class="flex size-5 shrink-0 items-center justify-center text-foreground"
            aria-hidden="true"
          >
            <span data-sound-volume-icon="muted" class="hidden">
              <.icon name={:volume_x} class="size-5" />
            </span>
            <span data-sound-volume-icon="low" class="hidden">
              <.icon name={:volume} class="size-5" />
            </span>
            <span data-sound-volume-icon="medium" class="hidden">
              <.icon name={:volume_1} class="size-5" />
            </span>
            <span data-sound-volume-icon="high"><.icon name={:volume_2} class="size-5" /></span>
          </span>
        </button>
        <label for="sound-volume-slider" class={@variant == :icon && "sr-only"}>Volume</label>
        <.input
          type="range"
          id="sound-volume-slider"
          name="sound-volume"
          min="0"
          max="100"
          step="1"
          value="100"
          aria-label="Sound volume"
          class={@slider_class}
        />
        <output :if={@variant == :label} for="sound-volume-slider"></output>
      </div>
    </div>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".SoundVolume">
      export default {
        mounted() {
          const slider = this.el.querySelector("#sound-volume-slider");
          const muteButton = this.el.querySelector("#sound-volume-button");
          const output = this.el.querySelector("output");
          const icons = Array.from(this.el.querySelectorAll("[data-sound-volume-icon]"));

          const clampVolume = (value) => {
            const volume = Number.parseInt(value, 10);
            if (!Number.isFinite(volume)) return 100;
            return Math.min(100, Math.max(0, volume));
          };

          const storedPreviousVolume = () => {
            const previous = clampVolume(localStorage.getItem("flamingo_sound_previous_volume"));
            return previous === 0 ? 100 : previous;
          };

          const storedVolume = () => {
            const stored = localStorage.getItem("flamingo_sound_volume");
            if (stored !== null) return clampVolume(stored);
            return localStorage.getItem("flamingo_sound_muted") === "true" ? 0 : 100;
          };

          const iconForVolume = (volume) => {
            if (volume === 0) return "muted";
            if (volume <= 33) return "low";
            if (volume <= 66) return "medium";
            return "high";
          };

          const applyVolume = (volume) => {
            const clampedVolume = clampVolume(volume);
            const visibleIcon = iconForVolume(clampedVolume);

            slider.value = clampedVolume;
            slider.style.setProperty("--slider-progress", `${clampedVolume}%`);
            window.__soundVolume = clampedVolume;
            window.__soundMuted = clampedVolume === 0;
            localStorage.setItem("flamingo_sound_volume", clampedVolume);
            localStorage.setItem("flamingo_sound_muted", window.__soundMuted);
            muteButton?.setAttribute("aria-pressed", window.__soundMuted);
            if (output) output.value = `${clampedVolume}%`;

            if (clampedVolume > 0) {
              localStorage.setItem("flamingo_sound_previous_volume", clampedVolume);
            }

            for (const icon of icons) {
              icon.classList.toggle("hidden", icon.dataset.soundVolumeIcon !== visibleIcon);
            }

            window.dispatchEvent(new CustomEvent("flamingo:volumechange", {
              detail: { volume: clampedVolume }
            }));
          };

          applyVolume(storedVolume());
          slider.addEventListener("input", () => applyVolume(slider.value));
          muteButton?.addEventListener("click", () => {
            applyVolume(window.__soundVolume === 0 ? storedPreviousVolume() : 0);
          });
        }
      }
    </script>
    """
  end

  attr :flash, :map, required: true
  attr :id, :string, default: "flash-group"

  def flash_group(assigns) do
    ~H"""
    <div
      id={@id}
      aria-live="polite"
      class="pointer-events-none fixed left-1/2 top-4 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-3"
    >
      <.flash kind={:info} flash={@flash} />
      <.flash kind={:success} flash={@flash} />
      <.flash kind={:error} flash={@flash} />

      <.flash
        id="client-error"
        kind={:error}
        title={gettext("We can't find the internet")}
        phx-disconnected={show(".phx-client-error #client-error") |> JS.remove_attribute("hidden")}
        phx-connected={hide("#client-error") |> JS.set_attribute({"hidden", ""})}
        hidden
      >
        {gettext("Attempting to reconnect")}
        <.icon name={:refresh_cw} class="ml-1 size-3 motion-safe:animate-spin" />
      </.flash>

      <.flash
        id="server-error"
        kind={:error}
        title={gettext("Something went wrong!")}
        phx-disconnected={show(".phx-server-error #server-error") |> JS.remove_attribute("hidden")}
        phx-connected={hide("#server-error") |> JS.set_attribute({"hidden", ""})}
        hidden
      >
        {gettext("Attempting to reconnect")}
        <.icon name={:refresh_cw} class="ml-1 size-3 motion-safe:animate-spin" />
      </.flash>
    </div>
    """
  end
end
