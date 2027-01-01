defmodule FlamingoWeb.UserLive.Settings do
  use FlamingoWeb, :live_view

  @impl true
  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} current_scope={@current_scope} show_sound_controls={false}>
      <div class="scribble-game history relative">
        <div class="history-trail">
          <.breadcrumb id="settings-breadcrumb">
            <:item>Account settings</:item>
          </.breadcrumb>
        </div>

        <section class="history-board board">
          <header>
            <h1 class="board-title">Account settings</h1>
          </header>
          <p id="signed-in-as" class="px-4 pt-5 pb-7 sm:px-6 text-lg font-semibold">
            Signed in with Google as
            <strong class="font-black wrap-anywhere">{@current_scope.user.email}</strong>
          </p>
          <div class="board-foot">
            <.button
              id="delete-account"
              type="button"
              phx-click="confirm_delete"
              variant="danger-ghost"
            >
              Delete account
            </.button>
            <.button id="account-log-out" href={~p"/users/log-out"} method="delete" variant="ghost">
              Log out
            </.button>
          </div>
        </section>

        <.modal
          :if={@confirm_delete}
          id="delete-account-confirmation"
          title="Delete your account?"
          on_cancel="cancel_delete"
          class="rounded-[22px]!"
        >
          <p class="text-sm">
            This permanently deletes your account, saved avatar and sign-ins.
            You can still play as a guest. <strong>This cannot be undone.</strong>
          </p>
          <.form
            for={@delete_form}
            id="delete-account-form"
            action={~p"/users/account"}
            method="delete"
            class="space-y-5"
          >
            <.input
              field={@delete_form[:confirm]}
              type="checkbox"
              label="I understand this permanently deletes my account."
              required
            />
            <div class="flex flex-wrap justify-end gap-3">
              <.button
                id="cancel-delete-account"
                type="button"
                phx-click="cancel_delete"
                variant="neutral"
              >
                Keep account
              </.button>
              <.button id="confirm-delete-account" variant="danger" class="font-bold">
                Delete account
              </.button>
            </div>
          </.form>
        </.modal>
      </div>
    </Layouts.app>
    """
  end

  @impl true
  def mount(_params, _session, socket) do
    {:ok, assign(socket, confirm_delete: false, delete_form: to_form(%{"confirm" => false}))}
  end

  @impl true
  def handle_event("confirm_delete", _params, socket) do
    {:noreply, assign(socket, confirm_delete: true)}
  end

  def handle_event("cancel_delete", _params, socket) do
    {:noreply, assign(socket, confirm_delete: false)}
  end
end
