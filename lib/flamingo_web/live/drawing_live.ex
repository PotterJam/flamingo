defmodule FlamingoWeb.DrawingLive do
  use FlamingoWeb, :live_view

  def mount(_params, _session, socket) do
    {:ok, socket}
  end

  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} background="" show_logo={false} show_sound_controls={false}>
      <.flamingo_background />
      <div class="scribble-game">
        <.link navigate={~p"/"} aria-label="Flamingo home" class="board-logo"><.logo /></.link>
        <section
          id="shared-drawing"
          phx-hook="SharedDrawing"
          phx-update="ignore"
          hidden
          aria-labelledby="shared-drawing-word"
          class="drawing-showcase shared-drawing board"
        >
          <div class="showcase-body">
            <div class="showcase-head">
              <div>
                <p class="w-full text-lg leading-tight font-semibold">
                  <strong id="shared-drawing-drawer" class="font-black"></strong> was trying to draw
                </p>
                <h1 id="shared-drawing-word"></h1>
              </div>
              <.button
                type="button"
                variant="ghost"
                size="icon"
                data-replay-shared-drawing
                aria-label="Replay drawing"
                id="replay-shared-drawing-button"
              >
                <.icon name={:refresh_cw} class="size-5" />
              </.button>
            </div>
            <div class="showcase-canvas">
              <canvas width="700" height="500"></canvas>
            </div>
            <div class="showcase-foot">
              <.button
                type="button"
                variant="ghost"
                id="copy-drawing-link-button"
                on_confirm_click={JS.dispatch("phx:copy-current-url")}
              >
                <span class="flex items-center gap-1.5">
                  <.icon name={:copy} class="size-4" /> Copy link
                </span>
              </.button>
            </div>
          </div>
        </section>
      </div>

      <div
        id="shared-drawing-clipboard-handler"
        phx-hook=".SharedDrawingClipboard"
        phx-update="ignore"
      >
      </div>
      <script :type={Phoenix.LiveView.ColocatedHook} name=".SharedDrawingClipboard">
        export default {
          mounted() {
            window.addEventListener("phx:copy-current-url", () => {
              navigator.clipboard.writeText(window.location.href)
            })
          }
        }
      </script>
    </Layouts.app>
    """
  end
end
