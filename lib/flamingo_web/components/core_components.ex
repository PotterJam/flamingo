defmodule FlamingoWeb.CoreComponents do
  @moduledoc """
  Provides core UI components.

  At first glance, this module may seem daunting, but its goal is to provide
  core building blocks for your application, such as tables, forms, and
  inputs. The components consist mostly of markup and are well-documented
  with doc strings and declarative assigns. You may customize and style
  them in any way you want, based on your application growth and needs.

  The foundation for styling is Tailwind CSS, a utility-first CSS framework,
  augmented with daisyUI, a Tailwind CSS plugin that provides UI components
  and themes. Here are useful references:

    * [daisyUI](https://daisyui.com/docs/intro/) - a good place to get
      started and see the available components.

    * [Tailwind CSS](https://tailwindcss.com) - the foundational framework
      we build on. You will use it for layout, sizing, flexbox, grid, and
      spacing.

    * [Phosphor Icons](https://phosphoricons.com) - see `icon/1` for usage.

    * [Phoenix.Component](https://hexdocs.pm/phoenix_live_view/Phoenix.Component.html) -
      the component system used by Phoenix. Some components, such as `<.link>`
      and `<.form>`, are defined there.

  """
  use Phoenix.Component
  use Gettext, backend: FlamingoWeb.Gettext

  alias Phoenix.LiveView.JS

  def clipboard_handler(assigns) do
    ~H"""
    <div id="clipboard-handler" phx-hook=".Clipboard" phx-update="ignore"></div>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".Clipboard">
      export default {
        mounted() {
          this.copy = (event) => {
            if (event.detail && event.detail.text) {
              navigator.clipboard.writeText(event.detail.text)
            }
          }
          window.addEventListener("phx:copy", this.copy)
        },
        destroyed() {
          window.removeEventListener("phx:copy", this.copy)
        }
      }
    </script>
    """
  end

  @doc """
  Renders flash notices.

  ## Examples

      <.flash kind={:info} flash={@flash} />
      <.flash kind={:info} phx-mounted={show("#flash")}>Welcome Back!</.flash>
  """
  attr :id, :string, doc: "the optional id of flash container"
  attr :flash, :map, default: %{}, doc: "the map of flash messages to display"
  attr :title, :string, default: nil
  attr :kind, :atom, values: [:info, :success, :error], doc: "used for styling and flash lookup"
  attr :rest, :global, doc: "the arbitrary HTML attributes to add to the flash container"

  slot :inner_block, doc: "the optional inner block that renders the flash message"

  def flash(assigns) do
    assigns = assign_new(assigns, :id, fn -> "flash-#{assigns.kind}" end)

    ~H"""
    <div
      :if={msg = render_slot(@inner_block) || Phoenix.Flash.get(@flash, @kind)}
      id={@id}
      phx-click={JS.push("lv:clear-flash", value: %{key: @kind}) |> hide("##{@id}")}
      phx-hook={@kind == :success && "FlamingoWeb.CoreComponents.AutoDismissFlash"}
      role="alert"
      class="pointer-events-auto w-full"
      {@rest}
    >
      <div class={[
        "flex items-start gap-3 rounded-base border-2 p-4 text-sm shadow-[4px_4px_0_0]",
        @kind == :info &&
          "border-sky-600 bg-[color-mix(in_oklab,var(--color-sky-50)_25%,white)] text-sky-900 shadow-sky-950",
        @kind == :success &&
          "border-green-600 bg-[color-mix(in_oklab,var(--color-green-50)_25%,white)] text-green-900 shadow-green-950",
        @kind == :error &&
          "border-red-600 bg-[color-mix(in_oklab,var(--color-red-50)_25%,white)] text-red-900 shadow-red-950"
      ]}>
        <.icon :if={@kind == :info} name={:info} class="size-5 shrink-0" />
        <.icon :if={@kind == :success} name={:check_circle} class="size-5 shrink-0" />
        <.icon :if={@kind == :error} name={:circle_alert} class="size-5 shrink-0" />
        <div class="min-w-0 flex-1 break-words">
          <p :if={@title} class="font-semibold">{@title}</p>
          <p>{msg}</p>
        </div>
        <button
          type="button"
          class="shrink-0 cursor-pointer opacity-60 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          aria-label={gettext("close")}
        >
          <.icon name={:x} class="size-5" />
        </button>
      </div>
    </div>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".AutoDismissFlash">
      export default {
        mounted() {
          this.startTimer();
        },
        updated() {
          if (this.message !== this.el.textContent) this.startTimer();
        },
        startTimer() {
          clearTimeout(this.timer);
          this.message = this.el.textContent;
          this.timer = setTimeout(() => this.el.click(), 5000);
        },
        destroyed() {
          clearTimeout(this.timer);
        }
      }
    </script>
    """
  end

  @doc """
  Renders a button with navigation support.

  ## Examples

      <.button>Send!</.button>
      <.button phx-click="go" variant="primary">Send!</.button>
      <.button navigate={~p"/"}>Home</.button>
  """
  attr :rest, :global,
    include: ~w(href navigate patch method download name value disabled type form)

  attr :class, :any, default: nil

  attr :variant, :string,
    default: "default",
    values: ~w(default neutral raised danger ghost danger-ghost outline)

  attr :size, :string, default: "default", values: ~w(default sm icon)
  attr :rounded, :boolean, default: false
  attr :on_confirm_click, :any, default: nil
  slot :inner_block, required: true

  def button(%{rest: _rest, on_confirm_click: on_confirm_click} = assigns)
      when not is_nil(on_confirm_click) do
    assigns =
      assigns
      |> assign(:confirm_click, JS.transition(on_confirm_click, "confirmed", time: 1000))
      |> assign(:computed_class, [
        "border-2 border-border transition-all cursor-pointer",
        if(assigns.rounded, do: "rounded-full", else: "rounded-base"),
        "disabled:opacity-50 disabled:cursor-not-allowed",
        "group/confirm",
        button_size_classes(assigns.size),
        button_variant_classes(assigns.variant),
        assigns.class
      ])

    ~H"""
    <button class={@computed_class} phx-click={@confirm_click} {@rest}>
      <span class="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:place-self-center">
        <span class="transition-opacity duration-200 group-[.confirmed]/confirm:opacity-0">
          {render_slot(@inner_block)}
        </span>
        <.icon
          name={:badge_check}
          class="h-5 w-5 opacity-0 transition-opacity duration-200 group-[.confirmed]/confirm:opacity-100"
        />
      </span>
    </button>
    """
  end

  def button(%{rest: rest} = assigns) do
    assigns =
      assign(assigns, :computed_class, [
        "border-2 border-border transition-all cursor-pointer",
        if(assigns.rounded, do: "rounded-full", else: "rounded-base"),
        "disabled:opacity-50 disabled:cursor-not-allowed",
        button_size_classes(assigns.size),
        button_variant_classes(assigns.variant),
        assigns.class
      ])

    if rest[:href] || rest[:navigate] || rest[:patch] do
      ~H"""
      <.link class={@computed_class} {@rest}>
        {render_slot(@inner_block)}
      </.link>
      """
    else
      ~H"""
      <button class={@computed_class} {@rest}>
        {render_slot(@inner_block)}
      </button>
      """
    end
  end

  defp button_size_classes("default"), do: "px-4 py-2 text-sm"
  defp button_size_classes("sm"), do: "px-2 py-1 text-xs"
  defp button_size_classes("icon"), do: "inline-flex h-12 w-12 items-center justify-center p-0"

  defp button_variant_classes("default"),
    do:
      "bg-primary text-primary-foreground shadow-shadow active:translate-x-box-shadow-x active:translate-y-box-shadow-y active:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0"

  defp button_variant_classes("neutral"),
    do:
      "bg-white text-foreground shadow-destructive active:translate-x-box-shadow-x active:translate-y-box-shadow-y active:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0"

  defp button_variant_classes("raised"),
    do:
      "text-foreground shadow-destructive active:translate-x-box-shadow-x active:translate-y-box-shadow-y active:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0"

  defp button_variant_classes("danger"),
    do:
      "bg-red-600 text-white shadow-shadow hover:bg-red-700 active:translate-x-box-shadow-x active:translate-y-box-shadow-y active:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0"

  defp button_variant_classes("ghost"), do: "border-transparent shadow-none hover:bg-primary/20"

  defp button_variant_classes("danger-ghost"),
    do: "border-transparent text-red-700 shadow-none hover:bg-red-50 hover:text-red-900"

  defp button_variant_classes("outline"), do: "bg-transparent text-foreground shadow-none"

  @doc """
  Renders a modal dialog over a dimmed page. Render it conditionally from the
  LiveView; `on_cancel` runs on Escape and on clicks outside the dialog.

      <.modal :if={@confirming} id="confirm-modal" title="Are you sure?" on_cancel="cancel">
        ...
      </.modal>
  """
  attr :id, :string, required: true
  attr :title, :string, required: true
  attr :on_cancel, :any, required: true, doc: "event name or JS command that closes the modal"
  attr :class, :any, default: nil, doc: "extra classes for the dialog panel"
  slot :inner_block, required: true

  def modal(assigns) do
    ~H"""
    <div
      id={@id}
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      phx-window-keydown={@on_cancel}
      phx-key="Escape"
    >
      <div
        class="absolute inset-0 bg-black/40"
        aria-hidden="true"
        phx-mounted={JS.transition({"ease-out duration-150", "opacity-0", "opacity-100"})}
      >
      </div>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={"#{@id}-title"}
        phx-click-away={@on_cancel}
        phx-mounted={
          JS.transition({"ease-out duration-150", "opacity-0 scale-95", "opacity-100 scale-100"})
          |> JS.focus_first()
        }
        class={[
          "relative w-full max-w-md space-y-4 rounded-base border-2 border-border bg-white p-6 shadow-shadow",
          @class
        ]}
      >
        <h2 id={"#{@id}-title"} class="text-xl font-bold">{@title}</h2>
        {render_slot(@inner_block)}
      </div>
    </div>
    """
  end

  attr :class, :any, default: nil
  slot :inner_block, required: true

  def button_group(assigns) do
    ~H"""
    <div class={[
      "flex border-2 border-border bg-white [&>button]:transition-colors [&>button:not(.bg-pink-300):hover]:bg-pink-100",
      @class
    ]}>
      {render_slot(@inner_block)}
    </div>
    """
  end

  attr :class, :any, default: nil
  slot :inner_block, required: true

  def rounded_box(assigns) do
    ~H"""
    <div class={[
      "rounded-rounded border-2 border-border shadow-rounded",
      @class
    ]}>
      {render_slot(@inner_block)}
    </div>
    """
  end

  @doc """
  Renders a navigation breadcrumb trail.

  ## Examples

      <.breadcrumb id="history-breadcrumb">
        <:item navigate={~p"/saved-lobby/friday-doodles"}>friday-doodles</:item>
        <:item>Game history</:item>
      </.breadcrumb>
  """
  attr :id, :string, default: nil
  attr :class, :any, default: nil

  slot :item, required: true do
    attr :navigate, :string
    attr :patch, :string
    attr :href, :string
  end

  def breadcrumb(assigns) do
    ~H"""
    <nav id={@id} aria-label="Breadcrumb" class={@class}>
      <ol class="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground sm:gap-2">
        <%= for {item, idx} <- Enum.with_index(@item) do %>
          <li :if={idx > 0} role="presentation" aria-hidden="true">
            <.icon name={:chevron_right} class="size-3.5 text-foreground/50" />
          </li>
          <li class="inline-flex items-center">
            <%= if item[:navigate] || item[:patch] || item[:href] do %>
              <.link
                navigate={item[:navigate]}
                patch={item[:patch]}
                href={item[:href]}
                class="text-foreground/70 underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {render_slot(item)}
              </.link>
            <% else %>
              <span aria-current="page" class="font-black text-foreground">
                {render_slot(item)}
              </span>
            <% end %>
          </li>
        <% end %>
      </ol>
    </nav>
    """
  end

  @badge_colors %{
    gray: "bg-gray-100 text-gray-600",
    pink: "bg-pink-100 text-pink-700",
    purple: "bg-purple-100 text-purple-700",
    green: "bg-green-100 text-green-700",
    amber: "bg-amber-100 text-amber-800"
  }

  @doc """
  Renders a soft pastel pill badge with text in the matching colour scale.
  """
  attr :color, :atom, default: :gray, values: [:gray, :pink, :purple, :green, :amber]
  attr :class, :any, default: nil
  slot :inner_block, required: true

  def badge(assigns) do
    assigns = assign(assigns, :color_class, Map.fetch!(@badge_colors, assigns.color))

    ~H"""
    <span class={[
      "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs leading-tight font-bold whitespace-nowrap",
      @color_class,
      @class
    ]}>
      {render_slot(@inner_block)}
    </span>
    """
  end

  @doc """
  Renders an input with label and error messages.

  A `Phoenix.HTML.FormField` may be passed as argument,
  which is used to retrieve the input name, id, and values.
  Otherwise all attributes may be passed explicitly.

  ## Types

  This function accepts all HTML input types, considering that:

    * You may also set `type="select"` to render a `<select>` tag

    * `type="checkbox"` is used exclusively to render boolean values

    * For live file uploads, see `Phoenix.Component.live_file_input/1`

  See https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input
  for more information. Unsupported types, such as radio, are best
  written directly in your templates.

  ## Examples

  ```heex
  <.input field={@form[:email]} type="email" />
  <.input name="my-input" errors={["oh no!"]} />
  ```

  ## Select type

  When using `type="select"`, you must pass the `options` and optionally
  a `value` to mark which option should be preselected.

  ```heex
  <.input field={@form[:user_type]} type="select" options={["Admin": "admin", "User": "user"]} />
  ```

  For more information on what kind of data can be passed to `options` see
  [`options_for_select`](https://hexdocs.pm/phoenix_html/Phoenix.HTML.Form.html#options_for_select/2).
  """
  attr :id, :any, default: nil
  attr :name, :any
  attr :label, :string, default: nil
  attr :value, :any

  attr :type, :string,
    default: "text",
    values: ~w(checkbox color date datetime-local email file month number password
               range search select tel text textarea time url week hidden)

  attr :field, Phoenix.HTML.FormField,
    doc: "a form field struct retrieved from the form, for example: @form[:email]"

  attr :errors, :list, default: []
  attr :checked, :boolean, doc: "the checked flag for checkbox inputs"
  attr :prompt, :string, default: nil, doc: "the prompt for select inputs"
  attr :options, :list, doc: "the options to pass to Phoenix.HTML.Form.options_for_select/2"
  attr :multiple, :boolean, default: false, doc: "the multiple flag for select inputs"
  attr :class, :any, default: nil, doc: "the input class to use over defaults"
  attr :error_class, :any, default: nil, doc: "the input error class to use over defaults"

  attr :rest, :global,
    include: ~w(accept autocomplete capture cols disabled form list max maxlength min minlength
                multiple pattern placeholder readonly required rows size step)

  def input(%{field: %Phoenix.HTML.FormField{} = field} = assigns) do
    errors = if Phoenix.Component.used_input?(field), do: field.errors, else: []

    assigns
    |> assign(field: nil, id: assigns.id || field.id)
    |> assign(:errors, Enum.map(errors, &translate_error(&1)))
    |> assign_new(:name, fn -> if assigns.multiple, do: field.name <> "[]", else: field.name end)
    |> assign_new(:value, fn -> field.value end)
    |> input()
  end

  def input(%{type: "hidden"} = assigns) do
    ~H"""
    <input type="hidden" id={@id} name={@name} value={@value} {@rest} />
    """
  end

  def input(%{type: "checkbox"} = assigns) do
    assigns =
      assign_new(assigns, :checked, fn ->
        Phoenix.HTML.Form.normalize_value("checkbox", assigns[:value])
      end)

    ~H"""
    <div class="fieldset">
      <label for={@id}>
        <input
          type="hidden"
          name={@name}
          value="false"
          disabled={@rest[:disabled]}
          form={@rest[:form]}
        />
        <span class="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            id={@id}
            name={@name}
            value="true"
            checked={@checked}
            class={@class || "nb-checkbox"}
            {@rest}
          />
          <span>{@label}</span>
        </span>
      </label>
      <.error :for={msg <- @errors}>{msg}</.error>
    </div>
    """
  end

  def input(%{type: "select"} = assigns) do
    ~H"""
    <div class="fieldset">
      <label for={@id}>
        <span :if={@label} class="mb-2 block text-sm">{@label}</span>
        <span class="relative block">
          <select
            id={@id}
            name={@name}
            class={[@class || "nb-select", @errors != [] && (@error_class || "nb-select-error")]}
            multiple={@multiple}
            {@rest}
          >
            <option :if={@prompt} value="">{@prompt}</option>
            {Phoenix.HTML.Form.options_for_select(@options, @value)}
          </select>
          <.icon
            :if={!@multiple}
            name={:chevron_down}
            class="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
          />
        </span>
      </label>
      <.error :for={msg <- @errors}>{msg}</.error>
    </div>
    """
  end

  def input(%{type: "textarea"} = assigns) do
    ~H"""
    <div class="fieldset">
      <label for={@id}>
        <span :if={@label} class="label mb-1">{@label}</span>
        <textarea
          id={@id}
          name={@name}
          class={[
            @class || "w-full textarea",
            @errors != [] && (@error_class || "textarea-error")
          ]}
          {@rest}
        >{Phoenix.HTML.Form.normalize_value("textarea", @value)}</textarea>
      </label>
      <.error :for={msg <- @errors}>{msg}</.error>
    </div>
    """
  end

  def input(%{type: "range"} = assigns) do
    min = assigns.rest[:min] || 0
    max = assigns.rest[:max] || 100
    value = assigns.value || min

    assigns =
      assigns
      |> assign(:value, value)
      |> assign(:slider_progress, range_progress(value, min, max))

    ~H"""
    <div class="fieldset">
      <label :if={@label} for={@id} class="label mb-1">{@label}</label>
      <input
        type="range"
        name={@name}
        id={@id}
        value={@value}
        class={["nb-slider", @class || "w-full"]}
        style={"--slider-progress: #{@slider_progress}%"}
        phx-hook=".RangeInput"
        {@rest}
      />
      <.error :for={msg <- @errors}>{msg}</.error>
    </div>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".RangeInput">
      export default {
        mounted() {
          this.updateProgress = () => {
            const min = Number(this.el.min || 0)
            const max = Number(this.el.max || 100)
            const value = Number(this.el.value)
            const progress = max === min ? 0 : ((value - min) / (max - min)) * 100
            this.el.style.setProperty("--slider-progress", `${Math.min(100, Math.max(0, progress))}%`)
          }

          this.updateProgress()
          this.el.addEventListener("input", this.updateProgress)
        },

        updated() {
          this.updateProgress()
        }
      }
    </script>
    """
  end

  # All other inputs text, datetime-local, url, password, etc. are handled here...
  def input(assigns) do
    ~H"""
    <div class="fieldset">
      <label for={@id}>
        <span :if={@label} class="label mb-1">{@label}</span>
        <input
          type={@type}
          name={@name}
          id={@id}
          value={Phoenix.HTML.Form.normalize_value(@type, @value)}
          class={[
            @class ||
              "w-full rounded-base border-2 border-border bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none",
            @errors != [] && (@error_class || "border-red-500")
          ]}
          {@rest}
        />
      </label>
      <.error :for={msg <- @errors}>{msg}</.error>
    </div>
    """
  end

  # Helper used by inputs to generate form errors
  defp error(assigns) do
    ~H"""
    <p class="mt-1.5 flex gap-2 items-center text-sm text-error">
      <.icon name={:circle_alert} class="size-5" />
      {render_slot(@inner_block)}
    </p>
    """
  end

  defp range_progress(value, min, max) do
    value = numeric_value(value)
    min = numeric_value(min)
    max = numeric_value(max)

    if max == min do
      0
    else
      value
      |> then(&((&1 - min) / (max - min) * 100))
      |> Kernel.max(0)
      |> Kernel.min(100)
    end
  end

  defp numeric_value(value) when is_number(value), do: value

  defp numeric_value(value) do
    case Float.parse(to_string(value)) do
      {number, _rest} -> number
      :error -> 0
    end
  end

  @doc """
  Renders a header with title.
  """
  slot :inner_block, required: true
  slot :subtitle
  slot :actions

  def header(assigns) do
    ~H"""
    <header class={[@actions != [] && "flex items-center justify-between gap-6", "pb-4"]}>
      <div>
        <h1 class="text-lg font-semibold leading-8">
          {render_slot(@inner_block)}
        </h1>
        <p :if={@subtitle != []} class="text-sm text-base-content/70">
          {render_slot(@subtitle)}
        </p>
      </div>
      <div class="flex-none">{render_slot(@actions)}</div>
    </header>
    """
  end

  @doc """
  Renders a table with generic styling.

  ## Examples

      <.table id="users" rows={@users}>
        <:col :let={user} label="id">{user.id}</:col>
        <:col :let={user} label="username">{user.username}</:col>
      </.table>
  """
  attr :id, :string, required: true
  attr :rows, :list, required: true
  attr :row_id, :any, default: nil, doc: "the function for generating the row id"
  attr :row_click, :any, default: nil, doc: "the function for handling phx-click on each row"

  attr :row_item, :any,
    default: &Function.identity/1,
    doc: "the function for mapping each row before calling the :col and :action slots"

  slot :col, required: true do
    attr :label, :string
  end

  slot :action, doc: "the slot for showing user actions in the last table column"

  def table(assigns) do
    assigns =
      with %{rows: %Phoenix.LiveView.LiveStream{}} <- assigns do
        assign(assigns, row_id: assigns.row_id || fn {id, _item} -> id end)
      end

    ~H"""
    <table class="table table-zebra">
      <thead>
        <tr>
          <th :for={col <- @col}>{col[:label]}</th>
          <th :if={@action != []}>
            <span class="sr-only">{gettext("Actions")}</span>
          </th>
        </tr>
      </thead>
      <tbody id={@id} phx-update={is_struct(@rows, Phoenix.LiveView.LiveStream) && "stream"}>
        <tr :for={row <- @rows} id={@row_id && @row_id.(row)}>
          <td
            :for={col <- @col}
            phx-click={@row_click && @row_click.(row)}
            class={@row_click && "hover:cursor-pointer"}
          >
            {render_slot(col, @row_item.(row))}
          </td>
          <td :if={@action != []} class="w-0 font-semibold">
            <div class="flex gap-4">
              <%= for action <- @action do %>
                {render_slot(action, @row_item.(row))}
              <% end %>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    """
  end

  @doc """
  Renders a data list.

  ## Examples

      <.list>
        <:item title="Title">{@post.title}</:item>
        <:item title="Views">{@post.views}</:item>
      </.list>
  """
  slot :item, required: true do
    attr :title, :string, required: true
  end

  def list(assigns) do
    ~H"""
    <ul class="list">
      <li :for={item <- @item} class="list-row">
        <div class="list-col-grow">
          <div class="font-bold">{item.title}</div>
          <div>{render_slot(item)}</div>
        </div>
      </li>
    </ul>
    """
  end

  @doc """
  Renders an icon.

  ## Examples

      <.icon name={:x} />
      <.icon name={:refresh_cw} class="ml-1 size-3 motion-safe:animate-spin" />
  """
  attr :name, :atom, required: true
  attr :class, :any, default: "size-4"

  # Left half of Tabler's laurel-wreath, with the ribbon omitted:
  # https://github.com/tabler/tabler-icons/blob/main/icons/outline/laurel-wreath.svg
  #
  # MIT License
  # Copyright (c) 2020-2026 Paweł Kuna
  #
  # Permission is hereby granted, free of charge, to any person obtaining a copy
  # of this software and associated documentation files (the "Software"), to deal
  # in the Software without restriction, including without limitation the rights
  # to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  # copies of the Software, and to permit persons to whom the Software is
  # furnished to do so, subject to the following conditions:
  #
  # The above copyright notice and this permission notice shall be included in all
  # copies or substantial portions of the Software.
  #
  # THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  # IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  # FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  # AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  # LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  # OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
  # SOFTWARE.
  def icon(%{name: :laurel_branch} = assigns) do
    ~H"""
    <svg
      class={@class}
      viewBox="0 0 13 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M6.436 8a8.6 8.6 0 0 0 -.436 2.727c0 4.017 2.686 7.273 6 7.273" />
      <path d="M6.267 18.826c1.5 -.575 1.733 -2.19 1.733 -2.19s-1.267 -1.038 -2.767 -.462c-1.5 .575 -1.733 2.19 -1.733 2.19s1.267 1.038 2.767 .462" />
      <path d="M2.906 12.14c1.281 1.266 3.016 .76 3.016 .76s.454 -1.772 -.828 -3.04c-1.281 -1.265 -3.016 -.76 -3.016 -.76s-.454 1.772 .828 3.04" />
      <path d="M5.48 5.23c-.292 1.666 1.02 2.77 1.02 2.77s1.603 -.563 1.895 -2.23c.292 -1.666 -1.02 -2.77 -1.02 -2.77s-1.603 .563 -1.895 2.23" />
    </svg>
    """
  end

  def icon(assigns) do
    assigns =
      assigns
      |> assign(
        :svg,
        apply(Lucideicons, assigns.name, [
          %{class: assigns.class, __changed__: nil}
        ])
      )

    ~H"""
    {@svg}
    """
  end

  attr :id, :string, required: true
  attr :label, :string, required: true
  attr :checked, :boolean, default: true
  attr :class, :any, default: nil

  def switch(assigns) do
    ~H"""
    <label for={@id} class={["flex cursor-pointer items-center gap-2", @class]}>
      <input
        type="checkbox"
        id={@id}
        role="switch"
        checked={@checked}
        class="nb-switch peer"
      />
      <span class="text-sm font-bold text-foreground select-none">{@label}</span>
    </label>
    """
  end

  ## JS Commands

  def show(js \\ %JS{}, selector) do
    JS.show(js,
      to: selector,
      time: 300,
      transition:
        {"transition-all ease-out duration-300",
         "opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95",
         "opacity-100 translate-y-0 sm:scale-100"}
    )
  end

  def hide(js \\ %JS{}, selector) do
    JS.hide(js,
      to: selector,
      time: 200,
      transition:
        {"transition-all ease-in duration-200", "opacity-100 translate-y-0 sm:scale-100",
         "opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"}
    )
  end

  @doc """
  Translates an error message using gettext.
  """
  def translate_error({msg, opts}) do
    # When using gettext, we typically pass the strings we want
    # to translate as a static argument:
    #
    #     # Translate the number of files with plural rules
    #     dngettext("errors", "1 file", "%{count} files", count)
    #
    # However the error messages in our forms and APIs are generated
    # dynamically, so we need to translate them by calling Gettext
    # with our gettext backend as first argument. Translations are
    # available in the errors.po file (as we use the "errors" domain).
    if count = opts[:count] do
      Gettext.dngettext(FlamingoWeb.Gettext, "errors", msg, msg, count, opts)
    else
      Gettext.dgettext(FlamingoWeb.Gettext, "errors", msg, opts)
    end
  end

  @doc """
  Translates the errors for a field from a keyword list of errors.
  """
  def translate_errors(errors, field) when is_list(errors) do
    for {^field, {msg, opts}} <- errors, do: translate_error({msg, opts})
  end
end
