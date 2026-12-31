defmodule FlamingoWeb.UserLive.Login do
  use FlamingoWeb, :live_view

  @dev_routes Application.compile_env(:flamingo, :dev_routes, false)

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} current_scope={@current_scope} show_sound_controls={false}>
      <Layouts.account_panel current_scope={@current_scope}>
        <header class="space-y-2">
          <h1 id="login-heading" class="text-3xl font-bold text-foreground">Sign in</h1>
          <p class="text-sm text-neutral-600">
            <%= if @current_scope do %>
              Sign in again to make changes to your account.
            <% else %>
              Save your avatar and keep a permanent link for your group's lobby.
              You can always play as a guest without signing in.
            <% end %>
          </p>
        </header>

        <.button
          id="google-sign-in"
          href={~p"/auth/google?#{@return_params}"}
          variant="neutral"
          class="flex w-full items-center justify-center gap-3 font-bold"
        >
          <.google_logo class="size-5" /> Sign in with Google
        </.button>

        <div
          :if={@dev_routes}
          id="dev-sign-in"
          class="space-y-3 rounded-base border-2 border-dashed border-border bg-secondary p-3 text-sm"
        >
          <p>
            Development only: sign in without Google. Any other test account works at <code>/dev/log-in/&lt;email&gt;</code>.
          </p>
          <.button
            id="dev-sign-in-button"
            href="/dev/log-in/test-user@flamingo.dev"
            variant="outline"
            class="w-full font-bold"
          >
            Sign in as test user
          </.button>
        </div>
      </Layouts.account_panel>
    </Layouts.app>
    """
  end

  @impl true
  def mount(params, _session, socket) do
    {:ok, assign(socket, dev_routes: @dev_routes, return_params: Map.take(params, ["return_to"]))}
  end
end
