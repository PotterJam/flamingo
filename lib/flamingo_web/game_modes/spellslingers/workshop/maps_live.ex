defmodule FlamingoWeb.GameModes.Spellslingers.Workshop.MapsLive do
  use FlamingoWeb, :live_view

  alias Flamingo.GameModes.Spellslingers.{Catalog, Maps, Terrain}
  alias Flamingo.GameModes.Spellslingers.MapIdeas
  alias Flamingo.Rooms
  alias FlamingoWeb.GameModes.Spellslingers, as: Mode

  import FlamingoWeb.GameModes.Spellslingers.Workshop.Components

  {width, height} = Flamingo.GameModes.Spellslingers.dimensions()
  @width width
  @height height

  def mount(_params, _session, socket) do
    dev? = Flamingo.DevTools.allowed?(socket.assigns.current_scope)

    if dev? or socket.assigns.live_action != :workshop do
      {:ok,
       socket
       |> assign(
         dev?: dev?,
         writable?: dev? and Maps.writable?(),
         page_title: "Map editor",
         width: @width,
         height: @height,
         opened: nil
       )
       |> assign_lists()
       |> assign_form(%{
         "name" => "Floating Isles (copy)",
         "id" => "isles_copy",
         "backdrop" => "isles",
         "texture" => "isles",
         "palette" => "isles",
         "bots" => "1"
       })
       |> allow_upload(:backdrop, upload_opts())
       |> allow_upload(:texture, upload_opts())}
    else
      {:ok, push_navigate(socket, to: ~p"/maps")}
    end
  end

  defp upload_opts,
    do: [
      accept: ~w(.webp),
      max_entries: 1,
      max_file_size: 12_000_000,
      auto_upload: true,
      progress: &uploaded/3
    ]

  defp assign_lists(socket) do
    ideas =
      if socket.assigns.dev?,
        do: MapIdeas.list_all(),
        else: MapIdeas.list_own(socket.assigns.current_scope)

    idea_ids = MapSet.new(MapIdeas.list_all(), &MapIdeas.arena_id/1)

    assign(socket,
      ideas: ideas,
      maps: Enum.reject(Catalog.maps(), fn {id, _} -> id in idea_ids end),
      saved_ids: Enum.map(Maps.all(), & &1.id),
      images: Maps.images(),
      palettes: Enum.map(Catalog.built_in_maps(), &elem(&1, 0))
    )
  end

  defp assign_form(socket, params), do: assign(socket, :form, to_form(params, as: :map))

  def render(assigns) do
    %{dev?: dev?, writable?: writable?, opened: opened} = assigns

    assigns =
      assign(assigns,
        reviewing?: dev? and opened != nil,
        saving?: writable? or not dev? or opened != nil,
        naming_file?: dev? and opened == nil,
        adding_art?: writable? and opened == nil,
        read_only?: dev? and not writable? and opened == nil,
        new_idea?: not dev? and opened == nil
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      current_scope={@current_scope}
      background=""
      show_sound_controls={false}
      show_logo={false}
      preload_sounds={false}
    >
      <main id="map-editor" class="fixed inset-0 flex flex-col bg-indigo-950 text-sm">
        <header class="flex items-center gap-3 border-b-2 border-border bg-paper px-3 py-1.5">
          <.workshop_tabs :if={@dev?} current={:maps} />
          <span :if={!@dev?} class="font-black">Make a map</span>
          <form id="map-load-form" phx-change="load" class="ml-4 flex items-center gap-1.5">
            <label for="map-load" class="font-bold">Open</label>
            <select
              id="map-load"
              name="map"
              class="rounded-base border-2 border-border bg-white px-2 py-0.5 font-bold"
            >
              <option value="">Choose a map…</option>
              <option value="new">New blank map</option>
              <optgroup :if={@ideas != []} label={if @dev?, do: "Players' ideas", else: "Your ideas"}>
                <option :for={idea <- @ideas} value={"idea:#{idea.id}"}>
                  {idea.name}{if @dev?, do: " by #{idea.maker_name}"} ({if idea.enabled,
                    do: "live",
                    else: "waiting for review"})
                </option>
              </optgroup>
              <optgroup label="Arenas">
                <option :for={{id, name} <- @maps} value={id}>
                  {name}{if id in @saved_ids, do: "", else: " (built in)"}
                </option>
              </optgroup>
            </select>
          </form>
          <div class="ml-auto flex items-center gap-2">
            <button
              :if={@reviewing?}
              id="map-reject"
              type="button"
              phx-click="reject"
              data-confirm="Reject and delete this idea?"
              class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-base border-2 border-border bg-white px-3 py-1 font-black text-rose-700 shadow-[0_2px_0_#111827] hover:bg-rose-50"
            >
              <.icon name={:trash_2} class="size-4" /> Reject
            </button>
            <button
              :if={@reviewing?}
              id="map-enable"
              type="button"
              phx-click={if @opened.enabled, do: "disable", else: "enable"}
              class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-base border-2 border-border bg-white px-3 py-1 font-black shadow-[0_2px_0_#111827] hover:bg-amber-100"
            >
              <.icon name={if @opened.enabled, do: :eye_off, else: :check} class="size-4" />
              {if @opened.enabled, do: "Disable", else: "Enable"}
            </button>
            <button
              :if={@saving?}
              id="map-save"
              type="button"
              phx-click={JS.dispatch("editor:save", to: "#map-canvas")}
              class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-base border-2 border-border bg-white px-3 py-1 font-black shadow-[0_2px_0_#111827] hover:bg-amber-100"
            >
              <.icon name={if @dev?, do: :save, else: :send} class="size-4" />
              {save_label(@dev?, @opened)}
            </button>
            <button
              id="map-play"
              type="button"
              phx-click={JS.dispatch("editor:play", to: "#map-canvas")}
              class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-base border-2 border-border bg-amber-400 px-3 py-1 font-black shadow-[0_2px_0_#111827] hover:bg-amber-300"
            >
              <.icon name={:play} class="size-4" /> Play
            </button>
          </div>
        </header>

        <div class="flex min-h-0 flex-1">
          <div
            id="map-tools"
            class="flex w-12 flex-col items-center gap-1 border-r-2 border-border bg-paper py-2"
          >
            <.tool tool="brush" icon={:paintbrush} label="Brush (B)" />
            <.tool tool="rect" icon={:square} label="Rectangle (R)" />
            <.tool tool="ellipse" icon={:circle} label="Ellipse (E)" />
            <.tool tool="fill" icon={:paint_bucket} label="Fill an area (G)" />
            <div class="my-1 h-0.5 w-6 bg-border" />
            <.tool tool="spawn" icon={:flag} label="Spawn point (S)" />
            <.tool tool="crate" icon={:package} label="Crate spot (C)" />
            <.tool tool="sea" icon={:waves} label="Sea level (W)" />
            <div class="my-1 h-0.5 w-6 bg-border" />
            <.mode mode="add" icon={:plus} label="Add land or markers" />
            <.mode mode="erase" icon={:eraser} label="Remove land or markers (X)" />
            <div class="my-1 h-0.5 w-6 bg-border" />
            <button
              type="button"
              id="map-undo"
              phx-click={JS.dispatch("editor:undo", to: "#map-canvas")}
              title="Undo (Ctrl+Z)"
              class="grid size-9 cursor-pointer place-items-center rounded-base hover:bg-amber-100"
            >
              <.icon name={:undo_2} class="size-5" />
            </button>
            <button
              type="button"
              id="map-redo"
              phx-click={JS.dispatch("editor:redo", to: "#map-canvas")}
              title="Redo (Ctrl+Shift+Z)"
              class="grid size-9 cursor-pointer place-items-center rounded-base hover:bg-amber-100"
            >
              <.icon name={:redo_2} class="size-5" />
            </button>
          </div>

          <div class="relative min-w-0 flex-1 overflow-hidden">
            <canvas
              id="map-canvas"
              phx-hook="MapEditor"
              data-width={@width}
              data-height={@height}
              phx-update="ignore"
              width="1000"
              height="500"
              tabindex="0"
              class="absolute inset-0 block size-full cursor-crosshair touch-none outline-none"
              aria-label="Map being edited"
            />
            <p
              id="map-status"
              phx-update="ignore"
              class="pointer-events-none absolute bottom-2 left-2 empty:hidden rounded-base bg-black/55 px-2 py-0.5 font-mono text-xs text-white"
            />
          </div>

          <aside class="w-64 space-y-3 overflow-y-auto border-l-2 border-border bg-paper p-3">
            <.form for={@form} id="map-form" phx-change="change" class="space-y-2">
              <.input field={@form[:name]} label="Name" id="map-name" />
              <.input
                :if={@naming_file?}
                field={@form[:id]}
                label="File name"
                id="map-id"
              />
              <.input
                field={@form[:backdrop]}
                type="select"
                label="Backdrop"
                options={@images.backdrops}
                id="map-backdrop"
              />
              <.input
                field={@form[:texture]}
                type="select"
                label="Ground texture"
                options={@images.textures}
                id="map-texture"
              />
              <.input
                field={@form[:palette]}
                type="select"
                label="Colours"
                options={@palettes}
                id="map-palette"
              />
              <.input
                field={@form[:bots]}
                type="select"
                label="AI flamingos when playing"
                options={Enum.map(1..5, &to_string/1)}
                id="map-bots"
              />
              <.live_file_input upload={@uploads.backdrop} class="hidden" />
              <.live_file_input upload={@uploads.texture} class="hidden" />
            </.form>

            <div :if={@adding_art?} class="space-y-1.5">
              <p class="font-bold">Add art, named after the file name</p>
              <div id="map-art" phx-hook="MapArtUpload" class="flex gap-1.5">
                <label class="flex-1 cursor-pointer rounded-base border-2 border-border bg-white px-2 py-1 text-center font-bold hover:bg-amber-100">
                  Backdrop <input type="file" accept="image/*" data-kind="backdrop" class="hidden" />
                </label>
                <label class="flex-1 cursor-pointer rounded-base border-2 border-border bg-white px-2 py-1 text-center font-bold hover:bg-amber-100">
                  Ground <input type="file" accept="image/*" data-kind="texture" class="hidden" />
                </label>
              </div>
              <p
                :for={entry <- @uploads.backdrop.entries ++ @uploads.texture.entries}
                class="text-xs text-stone-600"
              >
                Uploading {entry.client_name}… {entry.progress}%
              </p>
            </div>
            <p :if={@read_only?} class="text-xs text-stone-600">
              Saving maps and art works only in a local checkout. Play still works here.
            </p>
            <p :if={@opened} id="map-idea-status" class="text-xs text-stone-700">
              {if @dev?, do: "By #{@opened.maker_name}. "}{if @opened.enabled,
                do: "Live for everyone.",
                else: "Waiting for review."}
            </p>
            <p :if={@new_idea?} class="text-xs text-stone-600">
              Submit your map and a developer will play it. If they like it, it becomes an
              arena everyone can pick, with your name on it.
            </p>

            <div class="space-y-1 border-t-2 border-border pt-2 text-xs text-stone-700">
              <p class="font-bold text-stone-900">Brush size</p>
              <div id="map-size" phx-update="ignore">
                <input
                  type="range"
                  min="1"
                  max="30"
                  value="6"
                  id="map-size-input"
                  class="w-full accent-amber-500"
                />
              </div>
              <p>
                Drag to draw. Hold Alt to remove instead. Right-drag or Space-drag pans, and the
                wheel zooms. [ and ] resize the brush.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </Layouts.app>
    """
  end

  attr :tool, :string, required: true
  attr :icon, :atom, required: true
  attr :label, :string, required: true

  defp tool(assigns) do
    ~H"""
    <button
      type="button"
      id={"map-tool-#{@tool}"}
      data-tool={@tool}
      title={@label}
      aria-label={@label}
      phx-click={JS.dispatch("editor:tool", to: "#map-canvas", detail: %{tool: @tool})}
      class="grid size-9 cursor-pointer place-items-center rounded-base border-2 border-transparent hover:bg-amber-100 aria-pressed:border-border aria-pressed:bg-amber-300"
    >
      <.icon name={@icon} class="size-5" />
    </button>
    """
  end

  attr :mode, :string, required: true
  attr :icon, :atom, required: true
  attr :label, :string, required: true

  defp mode(assigns) do
    ~H"""
    <button
      type="button"
      id={"map-mode-#{@mode}"}
      data-mode={@mode}
      title={@label}
      aria-label={@label}
      phx-click={JS.dispatch("editor:mode", to: "#map-canvas", detail: %{mode: @mode})}
      class="grid size-9 cursor-pointer place-items-center rounded-base border-2 border-transparent hover:bg-amber-100 aria-pressed:border-border aria-pressed:bg-amber-300"
    >
      <.icon name={@icon} class="size-5" />
    </button>
    """
  end

  def handle_event("change", %{"map" => params}, socket) do
    old = socket.assigns.form.params
    params = Map.merge(old, params)

    params =
      if old["id"] == slug(old["name"]) and params["name"] != old["name"],
        do: Map.put(params, "id", slug(params["name"])),
        else: params

    {:noreply, socket |> assign_form(params) |> push_look()}
  end

  def handle_event("change", _params, socket), do: {:noreply, socket}

  def handle_event("load", %{"map" => ""}, socket), do: {:noreply, socket}

  def handle_event("load", %{"map" => "idea:" <> id}, socket) do
    case Enum.find(socket.assigns.ideas, &(&1.id == id)) do
      nil -> {:noreply, socket}
      idea -> {:noreply, open_idea(socket, idea)}
    end
  end

  def handle_event("load", %{"map" => "new"}, socket) do
    rows =
      for y <- 0..(@height - 1) do
        for x <- 0..(@width - 1),
            into: "",
            do: if(y >= @height - 30 and x >= 40 and x < @width - 40, do: "#", else: ".")
      end

    map = %{
      name: "New map",
      id: "new_map",
      look: look_of("isles"),
      water_level: @height - 6,
      spawns: [],
      crates: [],
      rows: rows
    }

    {:noreply, socket |> assign(:opened, nil) |> open(map)}
  end

  def handle_event("load", %{"map" => id}, socket) do
    socket = assign(socket, :opened, nil)

    case Maps.get(id) do
      nil ->
        case List.keyfind(Catalog.built_in_maps(), id, 0) do
          {id, name} ->
            {terrain, _} = Terrain.generate_terrain(id, :rand.seed_s(:exsss, 1))

            {:noreply,
             open(socket, %{
               name: "#{name} (copy)",
               id: "#{id}_copy",
               look: look_of(id),
               water_level: @height - 6,
               spawns: [],
               crates: [],
               rows: Maps.terrain_to_rows(terrain)
             })}

          nil ->
            {:noreply, socket}
        end

      map ->
        {:noreply, open(socket, Maps.to_json(map))}
    end
  end

  def handle_event("restored", %{"name" => name, "id" => id, "look" => look}, socket) do
    params =
      Map.merge(socket.assigns.form.params, %{
        "name" => name,
        "id" => id,
        "backdrop" => look["backdrop"],
        "texture" => look["texture"],
        "palette" => look["palette"]
      })

    {:noreply, socket |> assign_form(params) |> assign(:opened, own_idea(socket, id))}
  end

  def handle_event(event, _params, %{assigns: %{dev?: true, opened: %{} = idea}} = socket)
      when event in ["enable", "disable"] do
    {:ok, idea} = MapIdeas.set_enabled(idea, event == "enable")
    text = if idea.enabled, do: "is now an arena for everyone", else: "is no longer an arena"

    {:noreply,
     socket |> assign(opened: idea) |> assign_lists() |> put_flash(:info, "#{idea.name} #{text}.")}
  end

  def handle_event("reject", _params, %{assigns: %{dev?: true, opened: %{} = idea}} = socket) do
    {:ok, _} = MapIdeas.reject(idea)

    {:noreply,
     socket
     |> assign(opened: nil)
     |> assign_lists()
     |> put_flash(:info, "Rejected #{idea.name}.")}
  end

  def handle_event(event, _params, socket) when event in ["enable", "disable", "reject"],
    do: {:noreply, socket}

  def handle_event("save", draft, socket) do
    %{dev?: dev?, opened: opened, current_scope: scope} = socket.assigns

    with {:ok, map} <- Maps.from_json(playable(draft_json(socket, draft))),
         {:ok, socket, text} <- save(socket, dev?, opened, scope, map) do
      {:noreply, socket |> assign_lists() |> put_flash(:info, text)}
    else
      {:error, reason} ->
        {:noreply, put_flash(socket, :error, "Couldn't save: #{reason_text(reason)}.")}
    end
  end

  def handle_event("play", draft, socket) do
    json = playable(draft_json(socket, draft))
    scope = socket.assigns.current_scope
    name = scope.user.player_name || "Map maker"
    bots = String.to_integer(socket.assigns.form.params["bots"] || "1")

    with {:ok, map} <- Maps.from_json(json),
         {:ok, room_id} <- Rooms.create_room(),
         {:ok, token, _} <-
           Rooms.join(
             room_id,
             name,
             scope.user.avatar || Flamingo.Avatar.default(),
             scope.user.id
           ),
         {:ok, _} <- Rooms.connect(room_id, token),
         :ok <-
           Rooms.start_game(room_id, Mode.id(), Mode.engine(), %{
             map: map,
             arena_map: map.id,
             bots: bots,
             turn_length: 60
           }) do
      {:noreply, push_navigate(socket, to: Mode.path(room_id, token))}
    else
      {:error, reason} ->
        {:noreply, put_flash(socket, :error, "Couldn't start: #{reason_text(reason)}.")}
    end
  end

  defp save(socket, true, nil, _scope, map) do
    with :ok <- Maps.save(map), do: {:ok, socket, "Saved #{map.name}."}
  end

  defp save(socket, true, idea, _scope, map) do
    with {:ok, idea} <- MapIdeas.revise(idea, map),
         do: {:ok, assign(socket, :opened, idea), "Saved your changes to #{idea.name}."}
  end

  defp save(socket, false, opened, scope, map) do
    with {:ok, idea} <- MapIdeas.submit(scope, map, opened) do
      {:ok,
       socket
       |> assign(:opened, idea)
       |> assign_form(Map.put(socket.assigns.form.params, "id", MapIdeas.arena_id(idea)))
       |> push_look(),
       "Sent #{idea.name} for review. A developer will play it and may make it an arena for everyone."}
    end
  end

  defp save_label(true, nil), do: "Save"
  defp save_label(true, _idea), do: "Save changes"
  defp save_label(false, nil), do: "Submit idea"
  defp save_label(false, _idea), do: "Submit changes"

  defp playable(json),
    do: if(json["id"] =~ ~r/\A[a-z0-9_]{1,40}\z/, do: json, else: Map.put(json, "id", "draft"))

  defp open_idea(socket, idea) do
    map = MapIdeas.to_map(idea)

    socket
    |> open(%{Maps.to_json(map) | name: idea.name})
    |> assign(:opened, idea)
  end

  defp own_idea(socket, id) do
    with %{} = idea <- MapIdeas.get_by_arena_id(id),
         true <- socket.assigns.dev? or idea.user_id == socket.assigns.current_scope.user.id do
      idea
    else
      _ -> nil
    end
  end

  defp uploaded(kind, entry, socket) do
    if entry.done? do
      id = socket.assigns.form.params["id"]

      result =
        consume_uploaded_entry(socket, entry, fn %{path: path} ->
          {:ok, Maps.save_image(kind, id, File.read!(path))}
        end)

      case result do
        :ok ->
          field = Atom.to_string(kind)

          {:noreply,
           socket
           |> assign_lists()
           |> assign_form(Map.put(socket.assigns.form.params, field, id))
           |> push_look(fresh: kind)}

        {:error, reason} ->
          {:noreply, put_flash(socket, :error, "Couldn't add the image: #{reason_text(reason)}.")}
      end
    else
      {:noreply, socket}
    end
  end

  defp open(socket, map) do
    params =
      Map.merge(socket.assigns.form.params, %{
        "name" => map.name,
        "id" => map.id,
        "backdrop" => map.look.backdrop,
        "texture" => map.look.texture,
        "palette" => map.look.palette
      })

    socket
    |> assign_form(params)
    |> push_event("map-editor:load", map)
  end

  defp push_look(socket, opts \\ []) do
    p = socket.assigns.form.params

    push_event(socket, "map-editor:look", %{
      backdrop: p["backdrop"],
      texture: p["texture"],
      palette: p["palette"],
      name: p["name"],
      id: p["id"],
      fresh: opts[:fresh]
    })
  end

  defp draft_json(socket, draft) do
    p = socket.assigns.form.params

    Map.merge(draft, %{
      "id" => p["id"],
      "name" => p["name"],
      "look" => %{
        "backdrop" => p["backdrop"],
        "texture" => p["texture"],
        "palette" => p["palette"]
      }
    })
  end

  defp look_of(id), do: %{backdrop: id, texture: id, palette: id}

  defp slug(name) do
    (name || "")
    |> String.downcase()
    |> String.replace(~r/[^a-z0-9]+/, "_")
    |> String.trim("_")
    |> String.slice(0, 40)
  end

  defp reason_text(:invalid_id), do: "the file name may only use a–z, 0–9 and _"
  defp reason_text(:built_in_id), do: "that file name belongs to a built-in arena"
  defp reason_text(:read_only), do: "this server can't write files"
  defp reason_text(:invalid_look), do: "pick a backdrop, ground and colours"
  defp reason_text(:invalid_name), do: "set a file name first"
  defp reason_text(:not_webp), do: "it isn't a WebP image"
  defp reason_text(:too_many), do: "you have #{MapIdeas.max_per_player()} ideas already"
  defp reason_text(:not_yours), do: "that idea isn't yours"
  defp reason_text(reason), do: to_string(reason)
end
