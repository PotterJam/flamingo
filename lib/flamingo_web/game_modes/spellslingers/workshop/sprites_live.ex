defmodule FlamingoWeb.GameModes.Spellslingers.Workshop.SpritesLive do
  use FlamingoWeb, :live_view
  use Flamingo.GameModes.Spellslingers.Rules

  alias Flamingo.GameModes.Spellslingers.Catalog

  import FlamingoWeb.GameModes.Spellslingers.Workshop.Components

  def mount(_params, _session, socket) do
    if Flamingo.DevTools.allowed?(socket.assigns[:current_scope]) do
      {:ok, assign(socket, :data, data())}
    else
      {:ok, push_navigate(socket, to: ~p"/")}
    end
  end

  defp data do
    frames = Map.new(Enum.reverse(Catalog.spells() ++ [Catalog.surge()]), &{&1.sprite, &1.name})
    count = Enum.max(Map.keys(frames)) + 1
    static = Path.join(:code.priv_dir(:flamingo), "static/images/spellslingers")

    Jason.encode!(%{
      spells: for(n <- 0..(count - 1), do: frames[n] || "Frame #{n}"),
      guide: files(Path.join(static, "guide")),
      icons: for(f <- files(Path.join(static, "icons")), do: "/images/spellslingers/icons/#{f}"),
      colors: @palette
    })
  end

  defp files(dir) do
    case File.ls(dir) do
      {:ok, files} ->
        files |> Enum.filter(&(Path.extname(&1) in [".png", ".webp"])) |> Enum.sort()

      _ ->
        []
    end
  end

  @sheets [
    {"flamingo", "Flamingo"},
    {"spells", "Spell pictures"},
    {"boom", "Explosion"},
    {"crates", "Crates"},
    {"guide", "Guide scenes"},
    {"icons", "Uploaded icons"}
  ]

  def render(assigns) do
    assigns = assign(assigns, :sheets, @sheets)

    ~H"""
    <Layouts.app flash={@flash} background="" show_sound_controls={false} show_logo={false}>
      <div class="fixed inset-0 flex flex-col bg-paper text-sm">
        <header class="flex items-center gap-3 border-b-2 border-border px-3 py-1.5">
          <.workshop_tabs current={:sprites} />
        </header>
        <div
          id="sprite-scrubber"
          phx-hook="SpriteScrubber"
          phx-update="ignore"
          data-sprites={@data}
          class="grid min-h-0 flex-1 grid-cols-[13rem_1fr]"
        >
          <nav class="flex flex-col border-r-2 border-border py-1">
            <button
              :for={{id, label} <- @sheets}
              data-sheet={id}
              class="workshop-sheet px-3 py-1 text-left font-bold hover:bg-pink-100"
            >
              {label}
            </button>
          </nav>
          <section class="flex min-h-0 flex-col">
            <div class="flex flex-wrap items-center gap-3 border-b-2 border-border px-3 py-1.5">
              <select
                data-tag
                class="w-56 rounded-base border-2 border-border bg-white px-1 py-0.5 text-sm"
                aria-label="Animation"
              >
              </select>
              <button
                data-play
                class="rounded-base border-2 border-border px-2 font-bold hover:bg-pink-100"
              >
                Pause
              </button>
              <label class="flex items-center gap-1">
                Frame <input data-scrub type="range" min="0" value="0" class="w-40" />
              </label>
              <label class="flex items-center gap-1">
                Speed <input data-fps type="range" min="1" max="30" value="10" class="w-24" />
              </label>
              <label class="flex items-center gap-1">
                Zoom <input data-zoom type="range" min="25" max="300" value="100" class="w-24" />
              </label>
              <label class="flex items-center gap-1">
                <input data-onion type="checkbox" /> Onion skin
              </label>
              <label class="flex items-center gap-1"><input data-flip type="checkbox" /> Flip</label>
              <label class="flex items-center gap-1">
                Colour
                <select
                  data-tint
                  class="w-28 rounded-base border-2 border-border bg-white px-1 py-0.5 text-sm"
                >
                </select>
              </label>
              <select
                data-bg
                class="w-28 rounded-base border-2 border-border bg-white px-1 py-0.5 text-sm"
                aria-label="Background"
              >
                <option value="checker">Checker</option>
                <option value="sky">Sky</option>
                <option value="dark">Dark</option>
              </select>
            </div>
            <div class="grid min-h-0 flex-1 place-items-center overflow-auto p-4">
              <canvas data-view class="workshop-view max-w-full border-2 border-border"></canvas>
            </div>
            <p data-label class="px-3 py-1 font-bold"></p>
            <div data-strip class="flex gap-1 overflow-x-auto border-t-2 border-border p-2"></div>
          </section>
        </div>
      </div>
    </Layouts.app>
    """
  end
end
