defmodule FlamingoWeb.GameModes.Spellslingers.Workshop.SpellsLive do
  use FlamingoWeb, :live_view

  alias Flamingo.GameModes.Spellslingers.{Catalog, Recipe, Sandbox, Spellbook}
  alias Flamingo.GameModes.Spellslingers.SpellIdeas
  alias FlamingoWeb.SpellslingersComponents
  alias FlamingoWeb.GameModes.Spellslingers.Workshop.SpellDraft

  import FlamingoWeb.GameModes.Spellslingers.Workshop.Components

  @icons_dir "static/images/spellslingers/icons"

  @text_class "w-full rounded-base border-2 border-border bg-white px-1.5 py-0.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
  @select_class "w-full appearance-none rounded-base border-2 border-border bg-white py-0.5 pr-7 pl-1.5 text-sm"

  def mount(_params, _session, socket) do
    dev? = Flamingo.DevTools.allowed?(socket.assigns[:current_scope])

    if socket.assigns.live_action == :workshop and not dev? do
      {:ok, push_navigate(socket, to: ~p"/spells")}
    else
      dev? = socket.assigns.live_action == :workshop
      saved = Catalog.spells()

      socket =
        socket
        |> assign(
          dev?: dev?,
          saved: saved,
          spells: saved,
          ideas: %{},
          selected: hd(saved).id,
          writable?: dev? and Application.get_env(:flamingo, :dev_routes, false),
          traits: Enum.map(SpellslingersComponents.trait_labels(), &elem(&1, 0)),
          map: "isles",
          arena: Sandbox.new("isles")
        )
        |> load_ideas()

      socket =
        if dev?,
          do:
            allow_upload(socket, :icon,
              accept: ~w(.png .webp),
              max_entries: 1,
              max_file_size: 4_000_000,
              auto_upload: true,
              progress: &handle_progress/3
            ),
          else: socket

      {:ok, if(connected?(socket), do: push_arena(socket, true), else: socket)}
    end
  end

  defp load_ideas(%{assigns: assigns} = socket) do
    ideas =
      if assigns.dev?,
        do: SpellIdeas.list_all(),
        else: SpellIdeas.list_own(assigns.current_scope)

    idea_spells = Enum.map(ideas, &SpellIdeas.spell/1)
    others = Enum.reject(assigns.spells, &idea?/1)
    spells = if assigns.dev?, do: others ++ idea_spells, else: idea_spells ++ others

    selected =
      if Enum.any?(spells, &(&1.id == assigns.selected)),
        do: assigns.selected,
        else: hd(spells).id

    assign(socket,
      ideas: Map.new(ideas, &{SpellIdeas.spell_id(&1), &1}),
      spells: spells,
      selected: selected
    )
  end

  defp idea?(spell), do: String.starts_with?(spell.id, "idea_")

  def render(assigns) do
    spell = Enum.find(assigns.spells, &(&1.id == assigns.selected))
    changed = changed(assigns.spells, assigns.saved)
    saved_ids = MapSet.new(assigns.saved, & &1.id)
    {idea_spells, book} = Enum.split_with(assigns.spells, &idea?/1)
    {drafts, standard} = Enum.split_with(book, &(not MapSet.member?(saved_ids, &1.id)))

    groups =
      if assigns.dev?,
        do: [{"Spellbook", book}, {"Players' ideas", idea_spells}],
        else: [{"Your ideas", idea_spells ++ drafts}, {"Spells", standard}]

    assigns =
      assign(assigns,
        spell: spell,
        form: to_form(SpellDraft.params(spell), as: :spell),
        draft?: not idea?(spell) and not MapSet.member?(saved_ids, spell.id),
        id_editable?:
          assigns.dev? and not idea?(spell) and not MapSet.member?(saved_ids, spell.id),
        idea: assigns.ideas[spell.id],
        edited?: Enum.any?(assigns.saved, &(&1.id == spell.id and &1 != spell)),
        groups: Enum.reject(groups, &match?({_, []}, &1)),
        changed: changed,
        savable?: changed != [] and assigns.writable?,
        frame: if(spell.icon, do: nil, else: spell.sprite),
        status:
          if(changed == [],
            do: "Matches spellbook.exs",
            else: "#{length(changed)} unsaved: #{Enum.join(changed, ", ")}"
          ),
        icons: if(assigns.dev?, do: icons(), else: []),
        numbers: Enum.reject(SpellDraft.numbers(), &(elem(&1, 0) == :sprite)),
        text: @text_class,
        select: @select_class
      )

    ~H"""
    <Layouts.app flash={@flash} background="" show_sound_controls={false} show_logo={false}>
      <div id="workshop" class="fixed inset-0 flex flex-col bg-paper text-sm">
        <header class="flex items-center gap-3 border-b-2 border-border px-3 py-1.5">
          <%= if @dev? do %>
            <.workshop_tabs current={:spells} />
            <span class="ml-auto text-xs font-semibold text-gray-600">{@status}</span>
            <.button
              id="workshop-save"
              size="sm"
              phx-click="save"
              disabled={not @savable?}
              title={
                if @writable?,
                  do: "Write spellbook.exs and recompile",
                  else: "Saving needs a dev server"
              }
            >
              Save spellbook
            </.button>
          <% else %>
            <span class="font-black">Make a spell</span>
            <span class="text-xs text-gray-600">
              Build it, try it on the dummies, then submit it. Enabled ideas join the community spells.
            </span>
            <span id="spell-idea-count" class="ml-auto text-xs font-semibold text-gray-600">
              {map_size(@ideas)} of {SpellIdeas.max_per_player()} ideas
            </span>
          <% end %>
        </header>

        <div class="grid min-h-0 flex-1 grid-cols-[13rem_25rem_1fr]">
          <nav id="workshop-spells" class="flex min-h-0 flex-col border-r-2 border-border">
            <div class="min-h-0 flex-1 overflow-y-auto py-1">
              <section :for={{heading, list} <- @groups}>
                <h2 class="px-2 pt-1.5 text-[11px] font-black tracking-[0.15em] text-gray-500 uppercase">
                  {heading}
                </h2>
                <ul>
                  <li :for={s <- list}>
                    <button
                      id={"workshop-spell-#{s.id}"}
                      phx-click="pick"
                      phx-value-id={s.id}
                      class={[
                        "flex w-full items-center gap-2 px-2 py-1 text-left",
                        if(s.id == @selected, do: "bg-pink-300", else: "hover:bg-pink-100")
                      ]}
                    >
                      <SpellslingersComponents.spell_sprite spell={s} class="size-7 shrink-0" />
                      <span class="min-w-0 flex-1">
                        <span class="block truncate font-bold">{s.name}</span>
                        <span :if={@ideas[s.id]} class="block text-[10px] font-bold text-gray-600">
                          {if @ideas[s.id].enabled, do: "live", else: "waiting for review"}
                        </span>
                      </span>
                      <span
                        :if={s.id in @changed}
                        class="size-2 shrink-0 rounded-full bg-rose-600"
                        title="Unsaved"
                      />
                    </button>
                  </li>
                </ul>
              </section>
            </div>
            <div class="flex gap-1 border-t-2 border-border p-1.5">
              <.button id="workshop-new" size="sm" phx-click="new" class="flex-1">New</.button>
              <.button id="workshop-copy" size="sm" variant="neutral" phx-click="copy" class="flex-1">
                Copy
              </.button>
            </div>
          </nav>

          <section id="workshop-editor" class="min-h-0 overflow-y-auto border-r-2 border-border p-3">
            <.form
              for={@form}
              id="spell-form"
              phx-change="change"
              class="grid min-w-0 grid-cols-1 gap-3 [&_.nb-field]:min-w-0 [&_input]:min-w-0"
            >
              <div class="grid grid-cols-[1fr_auto] items-end gap-2">
                <.input field={@form[:name]} label="Name" class={@text} phx-debounce="200" />
                <.input
                  field={@form[:color]}
                  type="color"
                  label="Colour"
                  class="h-7 w-10 border-2 border-border"
                />
              </div>
              <.input
                :if={@id_editable?}
                field={@form[:id]}
                label="Id (letters, digits, _)"
                class={@text}
                phx-debounce="400"
              />
              <.input
                field={@form[:blurb]}
                type="textarea"
                label="Blurb"
                rows="2"
                class={@text}
                phx-debounce="300"
              />
              <div class="grid grid-cols-2 gap-2">
                <.input
                  field={@form[:cast]}
                  type="select"
                  label="Cast"
                  options={SpellDraft.casts(@spell)}
                  class={@select}
                />
                <.input
                  field={@form[:effect]}
                  type="select"
                  label="Effect"
                  options={SpellDraft.effects()}
                  class={@select}
                />
              </div>

              <.parts :if={@spell.effect == :recipe} spell={@spell} text={@text} select={@select} />
              <.scatter :if={@spell.scatter} scatter={@spell.scatter} text={@text} />
              <div :if={@spell.walk} class="grid grid-cols-3 gap-2">
                <.input
                  name="spell[walk][hops]"
                  value={@spell.walk.hops}
                  type="number"
                  label="Crawl hops"
                  class={@text}
                />
              </div>

              <fieldset class="grid min-w-0 gap-1">
                <legend class="mb-1 font-black">Numbers</legend>
                <div class="grid grid-cols-4 gap-x-2 gap-y-1">
                  <.input
                    :for={{key, label, kind, low, high} <- @numbers}
                    field={@form[key]}
                    type="number"
                    label={label}
                    min={low}
                    max={high}
                    step={if kind in [:float, :float?], do: "0.1", else: "1"}
                    class={@text}
                    phx-debounce="150"
                  />
                  <.input
                    field={@form[:ammo]}
                    type="number"
                    label="Ammo (∞)"
                    min="0"
                    class={@text}
                    phx-debounce="150"
                  />
                </div>
              </fieldset>

              <fieldset class="grid min-w-0 gap-1">
                <legend class="mb-1 font-black">Look and sound</legend>
                <div class="grid grid-cols-2 gap-x-3 gap-y-0">
                  <.input
                    :for={{key, label} <- SpellDraft.flags()}
                    field={@form[key]}
                    type="checkbox"
                    label={label}
                  />
                </div>
                <.input
                  field={@form[:school]}
                  type="select"
                  label="Sound school"
                  options={SpellDraft.schools()}
                  class={@select}
                />
              </fieldset>

              <fieldset class="grid min-w-0 gap-1.5">
                <legend class="mb-1 font-black">Picture</legend>
                <div id="workshop-frames" class="flex flex-wrap gap-1">
                  <button
                    :for={n <- 0..17}
                    type="button"
                    phx-click="sprite"
                    phx-value-n={n}
                    title={"spells.webp frame #{n}"}
                    class={[
                      "size-8 rounded-base border-2 p-0.5",
                      if(@frame == n,
                        do: "border-border bg-pink-300",
                        else: "border-transparent hover:border-border"
                      )
                    ]}
                  >
                    <SpellslingersComponents.spell_sprite spell={%{sprite: n}} class="size-full" />
                  </button>
                  <button
                    :for={url <- @icons}
                    type="button"
                    phx-click="icon"
                    phx-value-url={url}
                    title={Path.basename(url)}
                    class={[
                      "size-8 rounded-base border-2 p-0.5",
                      if(@spell.icon == url,
                        do: "border-border bg-pink-300",
                        else: "border-transparent hover:border-border"
                      )
                    ]}
                  >
                    <img src={url} alt="" class="size-full object-contain" />
                  </button>
                </div>
                <label
                  :if={@writable?}
                  class="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700"
                  phx-drop-target={@uploads.icon.ref}
                >
                  <.icon name={:upload} class="size-4" /> Upload a picture (PNG or WebP, square)
                  <.live_file_input upload={@uploads.icon} class="sr-only" />
                </label>
              </fieldset>

              <fieldset class="grid min-w-0 gap-1">
                <legend class="mb-1 font-black">Traits</legend>
                <input type="hidden" name="spell[traits][]" value="" />
                <div class="flex flex-wrap gap-x-3">
                  <label
                    :for={{key, label} <- SpellslingersComponents.trait_labels()}
                    class="flex items-center gap-1"
                  >
                    <input
                      type="checkbox"
                      name="spell[traits][]"
                      value={key}
                      checked={key in @spell.traits}
                      class="nb-checkbox"
                    />
                    {label}
                  </label>
                </div>
              </fieldset>

              <p :if={@idea} id="spell-idea-status" class="text-xs font-semibold text-gray-700">
                {if @dev?, do: "By #{@idea.maker_name}. ", else: ""}{if @idea.enabled,
                  do: "Live in the community spells.",
                  else: "Waiting for review."}
              </p>
              <div class="flex flex-wrap gap-2">
                <.button
                  :if={not @dev?}
                  id="spell-submit"
                  type="button"
                  size="sm"
                  phx-click="submit"
                >
                  {if @idea, do: "Submit changes", else: "Submit idea"}
                </.button>
                <%= if @dev? and @idea do %>
                  <.button id="idea-revise" type="button" size="sm" phx-click="revise">
                    Save changes
                  </.button>
                  <.button
                    id="idea-enable"
                    type="button"
                    size="sm"
                    variant="neutral"
                    phx-click={if @idea.enabled, do: "disable", else: "enable"}
                  >
                    {if @idea.enabled, do: "Disable", else: "Enable"}
                  </.button>
                  <.button
                    id="idea-to-book"
                    type="button"
                    size="sm"
                    variant="neutral"
                    phx-click="to_book"
                  >
                    Copy to spellbook
                  </.button>
                  <.button
                    id="idea-reject"
                    type="button"
                    size="sm"
                    variant="danger-ghost"
                    phx-click="reject"
                    data-confirm="Reject this idea? It is deleted for good."
                  >
                    Reject
                  </.button>
                <% end %>
                <.button
                  :if={@edited?}
                  type="button"
                  size="sm"
                  variant="neutral"
                  phx-click="revert"
                >
                  Undo edits
                </.button>
                <.button
                  :if={@draft?}
                  type="button"
                  size="sm"
                  variant="danger-ghost"
                  phx-click="delete"
                >
                  Remove draft
                </.button>
              </div>
            </.form>
          </section>

          <section class="flex min-h-0 flex-col">
            <div
              id="arena-stage"
              class="relative min-h-0 flex-1 overflow-hidden bg-indigo-950 [container-type:size]"
            >
              <div id="arena-sky" phx-update="ignore" class="absolute inset-0" />
              <canvas
                id="arena-canvas"
                phx-hook="SpellArena"
                phx-update="ignore"
                width="1000"
                height="500"
                tabindex="0"
                class="absolute inset-0 block size-full cursor-crosshair touch-none outline-none"
                aria-label="Practice arena"
              />
            </div>
            <form
              id="arena-controls"
              phx-change="map"
              class="flex items-center gap-2 border-t-2 border-border px-3 py-1.5"
            >
              <select
                name="map"
                class="w-40 rounded-base border-2 border-border bg-white px-1.5 py-0.5 text-sm"
              >
                {Phoenix.HTML.Form.options_for_select(
                  Enum.map(Catalog.maps(), fn {id, name} -> {name, id} end),
                  @map
                )}
              </select>
              <.button id="arena-reset" type="button" size="sm" variant="neutral" phx-click="reset">
                New arena
              </.button>
              <.button
                :if={@arena.runes != []}
                id="arena-detonate"
                type="button"
                size="sm"
                variant="neutral"
                phx-click="detonate"
              >
                Set off eggs
              </.button>
              <span class="ml-auto text-xs text-gray-600">
                Hold and release to throw · A/D walk · W/S jump · scroll to zoom
              </span>
            </form>
          </section>
        </div>
      </div>
    </Layouts.app>
    """
  end

  attr :spell, :map, required: true
  attr :text, :string, required: true
  attr :select, :string, required: true

  defp parts(assigns) do
    assigns =
      assign(assigns,
        recipe: Map.merge(Recipe.flight_defaults(), assigns.spell.recipe || %{}),
        specs: Map.new(Recipe.parts(), &{&1.part, &1})
      )

    ~H"""
    <fieldset
      id="workshop-parts"
      class="grid min-w-0 grid-cols-1 gap-2 rounded-base border-2 border-border bg-white p-2"
    >
      <legend class="px-1 font-black">Parts</legend>
      <div class="grid grid-cols-3 gap-2">
        <.input
          :for={{key, label, low, high} <- SpellDraft.flight()}
          name={"spell[recipe][#{key}]"}
          value={@recipe[key]}
          type="number"
          label={label}
          min={low}
          max={high}
          class={@text}
          phx-debounce="150"
        />
      </div>
      <.input
        name="spell[recipe][homing]"
        value={@recipe.homing}
        type="checkbox"
        label="Homes in on the nearest enemy as it falls"
      />
      <ol class="grid min-w-0 grid-cols-1 gap-1.5">
        <li
          :for={{part, i} <- Enum.with_index(@recipe.impact)}
          id={"part-#{i}"}
          class="grid min-w-0 grid-cols-1 gap-1"
        >
          <div class="flex items-center gap-1">
            <span class="shrink-0 font-bold">{i + 1}. {@specs[part.part].label}</span>
            <span class="min-w-0 truncate text-xs text-gray-600" title={@specs[part.part].info}>
              {@specs[part.part].info}
            </span>
            <button
              type="button"
              phx-click="move_part"
              phx-value-i={i}
              phx-value-by="-1"
              class="ml-auto"
              title="Earlier"
            >
              <.icon name={:arrow_up} class="size-4" />
            </button>
            <button type="button" phx-click="move_part" phx-value-i={i} phx-value-by="1" title="Later">
              <.icon name={:arrow_down} class="size-4" />
            </button>
            <button type="button" phx-click="remove_part" phx-value-i={i} title="Remove">
              <.icon name={:x} class="size-4" />
            </button>
          </div>
          <div :if={@specs[part.part].fields != []} class="grid grid-cols-3 gap-2">
            <%= for {key, label, default, low, high} <- @specs[part.part].fields do %>
              <.input
                :if={is_list(low)}
                name={"spell[recipe][impact][#{i}][#{key}]"}
                value={part[key] || default}
                type="select"
                label={label}
                options={low}
                class={@select}
              />
              <.input
                :if={not is_list(low)}
                name={"spell[recipe][impact][#{i}][#{key}]"}
                value={part[key]}
                placeholder={if default, do: "#{default}", else: "spell's"}
                type="number"
                label={label}
                min={low}
                max={high}
                class={@text}
                phx-debounce="150"
              />
            <% end %>
          </div>
        </li>
      </ol>
      <div class="flex flex-wrap gap-1">
        <button
          :for={spec <- Recipe.parts()}
          type="button"
          phx-click="add_part"
          phx-value-part={spec.part}
          title={spec.info}
          class="rounded-base border-2 border-border px-1.5 text-xs font-bold hover:bg-pink-100"
        >
          + {spec.label}
        </button>
      </div>
    </fieldset>
    """
  end

  attr :scatter, :map, required: true
  attr :text, :string, required: true

  defp scatter(assigns) do
    ~H"""
    <fieldset class="grid min-w-0 grid-cols-4 gap-2">
      <legend class="mb-1 font-black">Scattered bombs</legend>
      <div class="col-span-4">
        <.input
          name="spell[scatter][speeds]"
          value={Enum.join(@scatter.speeds, ", ")}
          label="Sideways speeds, one per bomb"
          class={@text}
          phx-debounce="400"
        />
      </div>
      <.input
        name="spell[scatter][lift]"
        value={-@scatter.lift}
        type="number"
        label="Lift"
        class={@text}
      />
      <.input
        :for={key <- [:radius, :damage, :knock]}
        name={"spell[scatter][bomb_#{key}]"}
        value={@scatter.bomb[key]}
        placeholder="spell's"
        type="number"
        label={"Bomb #{key}"}
        class={@text}
      />
    </fieldset>
    """
  end

  def handle_event("change", %{"spell" => params}, socket) do
    taken = for s <- socket.assigns.spells, s.id != socket.assigns.selected, do: s.id

    {:noreply, edit(socket, &SpellDraft.apply(&1, params, socket.assigns.traits, taken))}
  end

  def handle_event("change", _params, socket), do: {:noreply, socket}

  def handle_event("pick", %{"id" => id}, socket), do: {:noreply, select(socket, id)}

  def handle_event("sprite", %{"n" => n}, socket),
    do: {:noreply, edit(socket, &%{&1 | sprite: String.to_integer(n), icon: nil})}

  def handle_event("icon", %{"url" => url}, %{assigns: %{dev?: true}} = socket) do
    if url in icons(), do: {:noreply, edit(socket, &%{&1 | icon: url})}, else: {:noreply, socket}
  end

  def handle_event("add_part", %{"part" => part}, socket),
    do: {:noreply, edit(socket, &SpellDraft.add_part(&1, part))}

  def handle_event("remove_part", %{"i" => i}, socket),
    do: {:noreply, edit(socket, &SpellDraft.remove_part(&1, String.to_integer(i)))}

  def handle_event("move_part", %{"i" => i, "by" => by}, socket),
    do:
      {:noreply,
       edit(socket, &SpellDraft.move_part(&1, String.to_integer(i), String.to_integer(by)))}

  def handle_event("new", _params, socket) do
    spell = SpellDraft.blank(socket.assigns.spells)
    {:noreply, socket |> update(:spells, &(&1 ++ [spell])) |> select(spell.id) |> push_arena()}
  end

  def handle_event("copy", _params, socket) do
    original = current(socket)
    %{id: id} = SpellDraft.blank(socket.assigns.spells)
    spell = %{original | id: id, name: original.name <> " copy"}
    {:noreply, socket |> update(:spells, &(&1 ++ [spell])) |> select(id) |> push_arena()}
  end

  def handle_event("delete", _params, socket) do
    saved? = Enum.any?(socket.assigns.saved, &(&1.id == socket.assigns.selected))

    spells =
      if saved? or socket.assigns.selected in Map.keys(socket.assigns.ideas),
        do: socket.assigns.spells,
        else: Enum.reject(socket.assigns.spells, &(&1.id == socket.assigns.selected))

    {:noreply, socket |> assign(:spells, spells) |> select(hd(spells).id) |> push_arena()}
  end

  def handle_event("revert", _params, socket) do
    case Enum.find(socket.assigns.saved, &(&1.id == socket.assigns.selected)) do
      nil -> {:noreply, socket}
      saved -> {:noreply, edit(socket, fn _ -> saved end)}
    end
  end

  def handle_event("submit", _params, %{assigns: %{dev?: false}} = socket) do
    spell = current(socket)
    idea = socket.assigns.ideas[spell.id]

    case SpellIdeas.submit(socket.assigns.current_scope, %{spell | icon: nil}, idea) do
      {:ok, submitted} ->
        saved = Map.new(socket.assigns.saved, &{&1.id, &1})

        spells =
          for s <- socket.assigns.spells,
              s.id != spell.id or idea != nil or Map.has_key?(saved, s.id),
              do: if(s.id == spell.id and idea == nil, do: saved[s.id], else: s)

        {:noreply,
         socket
         |> assign(spells: spells, selected: SpellIdeas.spell_id(submitted))
         |> load_ideas()
         |> put_flash(:info, "Sent for review. A dev will look at it.")
         |> push_arena()}

      {:error, reason} ->
        {:noreply, put_flash(socket, :error, idea_error(reason))}
    end
  end

  def handle_event(action, _params, %{assigns: %{dev?: true}} = socket)
      when action in ~w(revise enable disable reject) do
    case socket.assigns.ideas[socket.assigns.selected] do
      nil ->
        {:noreply, socket}

      idea ->
        result =
          case action do
            "revise" -> SpellIdeas.revise(idea, current(socket))
            "enable" -> SpellIdeas.set_enabled(idea, true)
            "disable" -> SpellIdeas.set_enabled(idea, false)
            "reject" -> SpellIdeas.reject(idea)
          end

        message =
          %{
            "revise" => "Saved.",
            "enable" => "Live in the community spells.",
            "disable" => "Taken out of the community spells.",
            "reject" => "Rejected and deleted."
          }[action]

        case result do
          {:ok, _} ->
            {:noreply, socket |> load_ideas() |> put_flash(:info, message) |> push_arena()}

          {:error, reason} ->
            {:noreply, put_flash(socket, :error, idea_error(reason))}
        end
    end
  end

  def handle_event("to_book", _params, %{assigns: %{dev?: true}} = socket) do
    case socket.assigns.ideas[socket.assigns.selected] do
      nil ->
        {:noreply, socket}

      idea ->
        %{id: id} = SpellDraft.blank(socket.assigns.spells)
        copy = %{current(socket) | id: id, name: idea.name}
        {ideas, book} = Enum.split_with(socket.assigns.spells, &idea?/1)

        {:noreply,
         socket
         |> assign(:spells, book ++ [copy] ++ ideas)
         |> select(id)
         |> put_flash(:info, "Added as #{id}. Save the spellbook to keep it.")
         |> push_arena()}
    end
  end

  def handle_event("save", _params, %{assigns: %{dev?: true, writable?: true}} = socket) do
    book = Enum.reject(socket.assigns.spells, &idea?/1)
    Spellbook.write(book)

    reloaded =
      if Code.ensure_loaded?(Phoenix.CodeReloader),
        do: Phoenix.CodeReloader.reload(FlamingoWeb.Endpoint),
        else: :ok

    socket = assign(socket, :saved, book)

    case reloaded do
      :ok ->
        {:noreply, put_flash(socket, :info, "Saved. New matches use these spells.")}

      {:error, output} ->
        {:noreply, put_flash(socket, :error, "Saved, but it didn't compile: #{output}")}
    end
  end

  def handle_event("save", _params, socket), do: {:noreply, socket}

  def handle_event("map", %{"map" => map}, socket) do
    if map in Catalog.map_ids(),
      do: {:noreply, socket |> assign(:map, map) |> reset()},
      else: {:noreply, socket}
  end

  def handle_event("reset", _params, socket), do: {:noreply, reset(socket)}

  def handle_event("detonate", _params, socket),
    do: {:noreply, play(socket, &Sandbox.detonate/1)}

  def handle_event("select_spell", %{"spell" => id}, socket) do
    socket = select(socket, id)

    case current(socket) do
      %{id: ^id, input: "instant"} = spell ->
        {:noreply, play(socket, &Sandbox.cast(&1, spell, 0, 0))}

      _ ->
        {:noreply, socket}
    end
  end

  def handle_event("cast", %{"spell" => id, "angle" => angle, "power" => power}, socket)
      when is_number(angle) and is_number(power) do
    case spell(socket, id) do
      nil -> {:noreply, socket}
      spell -> {:noreply, play(socket, &Sandbox.cast(&1, spell, angle, power))}
    end
  end

  def handle_event("place", %{"spell" => id, "x" => x, "y" => y}, socket)
      when is_number(x) and is_number(y) do
    case spell(socket, id) do
      nil -> {:noreply, socket}
      spell -> {:noreply, play(socket, &Sandbox.cast(&1, spell, 0, 0, {x * 1.0, y * 1.0}))}
    end
  end

  def handle_event("walk", %{"dir" => dir}, socket), do: move(socket, {:walk, dir(dir)})
  def handle_event("rise", %{"dir" => dir}, socket), do: move(socket, {:rise, dir(dir)})

  def handle_event("jump", %{"kind" => kind, "dir" => dir}, socket) when kind in ["high", "long"],
    do: move(socket, {:jump, String.to_existing_atom(kind), dir(dir)})

  def handle_event(_event, _params, socket), do: {:noreply, socket}

  defp idea_error(:too_many),
    do: "You have #{SpellIdeas.max_per_player()} ideas already. Change one of them instead."

  defp idea_error(:broken), do: "That spell breaks when cast. Try it on the dummies first."
  defp idea_error(:not_yours), do: "That idea isn't yours."
  defp idea_error(_), do: "Give it a name of up to 60 letters."

  defp handle_progress(:icon, entry, socket) do
    if entry.done? and socket.assigns.dev? do
      spell = current(socket)
      dir = Path.join(:code.priv_dir(:flamingo), @icons_dir)
      File.mkdir_p!(dir)

      [url] =
        consume_uploaded_entries(socket, :icon, fn %{path: path}, entry ->
          name =
            "#{spell.id}-#{System.unique_integer([:positive])}#{Path.extname(entry.client_name)}"

          File.cp!(path, Path.join(dir, name))
          {:ok, "/images/spellslingers/icons/#{name}"}
        end)

      {:noreply, edit(socket, &%{&1 | icon: url})}
    else
      {:noreply, socket}
    end
  end

  defp dir(dir) when dir in [-1, "-1"], do: -1
  defp dir(_dir), do: 1

  defp current(socket), do: spell(socket, socket.assigns.selected)
  defp spell(socket, id), do: Enum.find(socket.assigns.spells, &(&1.id == id))

  defp edit(socket, fun) do
    id = socket.assigns.selected
    edited = fun.(current(socket))
    spells = Enum.map(socket.assigns.spells, &if(&1.id == id, do: edited, else: &1))

    socket
    |> assign(spells: spells, selected: edited.id)
    |> push_arena()
    |> push_event("arena_select", %{spell: edited.id})
  end

  defp select(socket, id) do
    if spell(socket, id),
      do: socket |> assign(:selected, id) |> push_event("arena_select", %{spell: id}),
      else: socket
  end

  defp move(socket, command) do
    case Sandbox.move(socket.assigns.arena, command) do
      {:ok, arena} ->
        {:noreply, socket |> assign(:arena, arena) |> push_arena()}

      {:error, :blocked} ->
        {:noreply, push_event(socket, "arena_blocked", %{jump: match?({:jump, _, _}, command)})}

      {:error, _} ->
        {:noreply, socket}
    end
  end

  defp play(socket, cast) do
    arena = cast.(socket.assigns.arena)
    socket |> assign(:arena, arena) |> push_arena()
  rescue
    error ->
      socket
      |> put_flash(:error, "That cast failed: #{Exception.message(error)}")
      |> push_event("arena_unlock", %{})
  end

  defp reset(socket) do
    count = socket.assigns.arena.timeline_count
    arena = %{Sandbox.new(socket.assigns.map) | timeline_count: count}
    socket |> assign(:arena, arena) |> push_arena(true)
  end

  defp push_arena(socket, full? \\ false) do
    %{arena: arena, spells: spells, selected: selected} = socket.assigns
    push_event(socket, "arena_state", Sandbox.client_state(arena, spells, selected, full?))
  end

  defp changed(spells, saved) do
    spells = Enum.reject(spells, &idea?/1)
    saved_by_id = Map.new(saved, &{&1.id, &1})
    edited = for s <- spells, saved_by_id[s.id] != s, do: s.id
    removed = for s <- saved, not Enum.any?(spells, &(&1.id == s.id)), do: s.id
    edited ++ removed
  end

  defp icons do
    dir = Path.join(:code.priv_dir(:flamingo), @icons_dir)

    case File.ls(dir) do
      {:ok, files} ->
        for f <- Enum.sort(files),
            Path.extname(f) in [".png", ".webp"],
            do: "/images/spellslingers/icons/#{f}"

      _ ->
        []
    end
  end
end
