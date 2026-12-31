defmodule FlamingoWeb.GameComponents do
  use Phoenix.Component

  alias Flamingo.Avatar
  alias Phoenix.LiveView.JS

  import FlamingoWeb.CoreComponents, only: [button: 1, button_group: 1, icon: 1, input: 1]

  attr :class, :any, default: nil
  attr :radius, :string, default: nil, doc: "Optional CSS border radius, such as 30px or 2rem"
  attr :rest, :global
  slot :inner_block, required: true

  def box(assigns) do
    ~H"""
    <div
      class={[
        "rounded-base border-2 border-border shadow-shadow",
        @class
      ]}
      style={@radius && "border-radius: #{@radius}"}
      {@rest}
    >
      {render_slot(@inner_block)}
    </div>
    """
  end

  attr :class, :any, default: nil
  attr :radius, :string, default: nil, doc: "Optional CSS border radius, forwarded to the box"
  attr :rest, :global
  slot :inner_block, required: true

  def card(assigns) do
    ~H"""
    <.box class={["bg-background", @class]} radius={@radius} {@rest}>
      {render_slot(@inner_block)}
    </.box>
    """
  end

  attr :class, :any, default: nil

  def separator(assigns) do
    ~H"""
    <hr class={["border-t-2 border-border", @class]} />
    """
  end

  # Rows must cover the tallest realistic viewport (portrait QHD ~2560 CSS px)
  # and columns the widest (4K ~3840 CSS px plus drift animation overshoot),
  # including the off-screen start of each animated row.
  @num_rows 66
  @num_cols 27
  @row_height_rem 2.5

  @flamingo_rows (for row <- 0..(@num_rows - 1) do
                    %{
                      top: row * @row_height_rem,
                      left: if(rem(row, 2) == 0, do: -10, else: -15),
                      mode_row?: rem(row, 2) != 0,
                      row_class: if(rem(row, 2) == 0, do: "bg-row-even", else: "bg-row-odd")
                    }
                  end)

  attr :mode, :atom,
    default: FlamingoWeb.GameModes.Classic,
    doc: "the `FlamingoWeb.GameMode` whose colours and banner to show"

  def flamingo_background(assigns) do
    assigns =
      assign(assigns,
        rows: @flamingo_rows,
        repetitions: @num_cols,
        theme: assigns.mode.theme()
      )

    ~H"""
    <div
      id="flamingo-background"
      data-game-mode={@mode.id()}
      class={["fixed inset-0 -z-10 overflow-hidden", @theme.game]}
    >
      <div class="relative h-full w-full">
        <div
          :for={row <- @rows}
          class={[
            "font-retro-display absolute flex w-max gap-4 text-lg font-extrabold whitespace-nowrap opacity-30 select-none",
            @theme.game_text,
            row.row_class
          ]}
          style={"top: #{row.top}rem; left: #{row.left}rem"}
          aria-hidden="true"
        >
          <span :for={_ <- 1..@repetitions}>
            {if row.mode_row?, do: @theme.banner, else: "FLAMINGO"}
          </span>
        </div>
      </div>
    </div>
    """
  end

  attr :size, :atom, default: :compact, values: [:compact, :hero]
  attr :class, :any, default: nil
  attr :rest, :global

  def logo(assigns) do
    ~H"""
    <span
      id="flamingo-logo"
      role="img"
      aria-label="Flamingo"
      phx-hook=".RandomLogo"
      phx-update="ignore"
      data-logo-variant="pixel"
      class={[
        "flamingo-logo relative block aspect-[16/5] shrink-0",
        if(@size == :hero, do: "w-full max-w-lg", else: "w-32 sm:w-40"),
        @class
      ]}
      {@rest}
    >
      <img
        src="/images/brand/logo-pixel.png"
        alt=""
        class="flamingo-logo-image flamingo-logo-pixel absolute inset-0 size-full object-contain"
      />
      <img
        src="/images/brand/logo-sketchbook.png"
        alt=""
        class="flamingo-logo-image flamingo-logo-sketchbook absolute inset-0 size-full object-contain"
      />
      <img
        src="/images/brand/logo-classic.png"
        alt=""
        class="flamingo-logo-image flamingo-logo-classic absolute inset-0 size-full object-contain"
      />
    </span>
    <script :type={Phoenix.LiveView.ColocatedHook} name=".RandomLogo">
      export default {
        mounted() {
          const variants = ["pixel", "sketchbook", "classic"];
          this.el.dataset.logoVariant = variants[Math.floor(Math.random() * variants.length)];
        }
      }
    </script>
    """
  end

  # Each animal's traced parts, keyed by {part, animal index}. Regenerate them with
  # `uv run assets/avatar/trace_parts.py`.
  @avatar_parts_dir Path.expand("../../../priv/avatar_parts", __DIR__)
  @avatar_parts (for {animal, index} <- Avatar.animals(), part <- Avatar.parts(), into: %{} do
                   path = Path.join([@avatar_parts_dir, animal, "#{part}.svg"])
                   @external_resource path
                   {{part, index}, File.read!(path)}
                 end)

  attr :avatar, :map, default: %{}
  attr :class, :any, default: nil
  attr :label, :string, default: "Creature avatar"

  def flamingo_avatar(assigns) do
    avatar = Avatar.normalize(assigns.avatar)

    assigns =
      assign(assigns,
        avatar: avatar,
        head_color: Avatar.color(avatar["head_color"]),
        body_color: Avatar.color(avatar["body_color"]),
        legs_color: Avatar.color(avatar["legs_color"]),
        feet_color: Avatar.color(avatar["feet_color"])
      )

    ~H"""
    <svg
      viewBox="0 0 130 145"
      role="img"
      aria-label={@label}
      class={@class}
      style={"--h: #{@head_color}; --b: #{@body_color}; --l: #{@legs_color}; --f: #{@feet_color}"}
      xmlns="http://www.w3.org/2000/svg"
    >
      <%!-- Drawn back to front, so legs cover the feet and the head's neck covers the body --%>
      <g :for={part <- ~w(feet legs body head)} data-avatar-part-root={part}>
        <%= if @avatar["#{part}_drawing"] == "" do %>
          {avatar_part(part, @avatar[part])}
        <% else %>
          <.avatar_drawing
            drawing={@avatar["#{part}_drawing"]}
            color={"var(--#{String.first(part)})"}
            default_width={if part == "feet", do: 4, else: 6}
          />
        <% end %>
      </g>
    </svg>
    """
  end

  defp avatar_part(part, index), do: Phoenix.HTML.raw(Map.fetch!(@avatar_parts, {part, index}))

  attr :drawing, :string, required: true
  attr :color, :string, required: true
  attr :default_width, :integer, default: 6

  defp avatar_drawing(assigns) do
    assigns =
      assign(assigns, :strokes, Avatar.drawing_strokes(assigns.drawing, assigns.default_width))

    ~H"""
    <g :for={stroke <- @strokes} fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d={stroke["path"]} stroke="#111827" stroke-width={stroke["width"] + 4} />
      <path d={stroke["path"]} stroke={@color} stroke-width={stroke["width"]} />
    </g>
    """
  end

  attr :word, :string, default: nil
  attr :show_word, :boolean, default: false
  attr :revealed_indices, :list, default: []
  attr :turn_start_time, :any, default: nil
  attr :turn_end_time, :any, default: nil
  attr :show_timer, :boolean, default: false
  slot :details

  def game_header(assigns) do
    {display, hint_chars, letter_count} =
      case {assigns.word, assigns.show_word} do
        {nil, _} ->
          {nil, nil, nil}

        {word, true} ->
          {word, nil, nil}

        {word, false} ->
          chars =
            word
            |> Flamingo.Words.mask(assigns.revealed_indices)
            |> String.graphemes()

          count =
            word
            |> String.split([" ", "-"], trim: true)
            |> Enum.map(&String.length/1)
            |> Enum.join("-")

          {word, chars, count}
      end

    assigns =
      assign(assigns,
        display: display,
        hint_chars: hint_chars,
        letter_count: letter_count,
        length: String.length("#{display}") + div(String.length("#{letter_count}") + 2, 2),
        longest: "#{display}" |> String.split(" ") |> Enum.map(&String.length/1) |> Enum.max()
      )

    ~H"""
    <header id="game-header" class="game-header">
      <div
        :if={@show_timer}
        id="turn-timer"
        phx-hook="TurnDrain"
        phx-update="ignore"
        data-start-time={@turn_start_time && DateTime.to_iso8601(@turn_start_time)}
        data-end-time={@turn_end_time && DateTime.to_iso8601(@turn_end_time)}
        class="game-drain"
        aria-hidden="true"
      >
        <span></span>
      </div>
      <div class="game-details">{render_slot(@details)}</div>
      <h1>
        <span
          :if={@display}
          class="game-word"
          style={"--length: #{@length}; --longest: #{@longest}"}
        >
          <span :if={@hint_chars} id="game-word-hint" class="tracking-[0.12em]">
            {Enum.join(@hint_chars)}
          </span>
          <span :if={!@hint_chars} id="game-word-answer">{@display}</span>
          <small :if={@letter_count} id="game-word-lengths">{@letter_count}</small>
        </span>
      </h1>
      <.starburst_timer
        :if={@turn_end_time}
        position_class="game-timer"
        size_class="size-20"
        text_class="text-2xl"
        fill="#fef08a"
        stroke="#252438"
        stroke_width="7"
        timer_id="turn-seconds"
        end_time={DateTime.to_iso8601(@turn_end_time)}
      />
    </header>
    """
  end

  attr :players, :map, required: true
  attr :player_order, :list, required: true
  attr :teams, :map, default: %{}
  attr :team_scores, :map, default: %{}
  attr :team_drawers, :list, default: []
  attr :viewer_id, :string, default: nil
  attr :drawer_id, :string, default: nil
  attr :correct_guesses, :any, default: MapSet.new()
  attr :gains, :map, default: %{}
  attr :team_gains, :map, default: %{}
  attr :turn_scores, :boolean, default: false
  slot :inner_block

  def player_list_panel(assigns) do
    %{players: players, gains: gains, team_scores: team_scores} = assigns

    player_order =
      if assigns.turn_scores,
        do: Enum.sort_by(assigns.player_order, &{-Map.get(gains, &1, 0), -players[&1].score}),
        else: Enum.sort_by(assigns.player_order, &(-players[&1].score))

    assigns =
      assign(assigns,
        top_gain: gains |> Map.values() |> Enum.max(fn -> 0 end) |> max(1),
        player_groups:
          player_order
          |> Enum.group_by(&Map.get(assigns.teams, &1))
          |> Enum.sort_by(fn {team, _players} ->
            {is_nil(team), -Map.get(team_scores, team, 0), team}
          end)
      )

    ~H"""
    <aside class="game-players">
      <h2 :if={@teams == %{}}>{if @turn_scores, do: "Turn scores", else: "Players"}</h2>
      <div id="player-list-scroll" class="game-players-scroll">
        <section :for={{team, player_order} <- @player_groups}>
          <h2
            :if={@teams != %{}}
            id={"team-title-#{team || "spectators"}"}
            data-own-team={to_string(team != nil and team == @teams[@viewer_id])}
            class="game-team"
          >
            <span class="flex-1">{if team, do: "Team #{team}", else: "Spectators"}</span>
            <span :if={@team_gains[team]} id={"team-score-gain-row-#{team}"}>
              <.score_gain gain={@team_gains[team]} />
            </span>
            <span :if={team}>{@team_scores[team]} pts</span>
          </h2>
          <ul id={
            cond do
              @teams != %{} -> "team-players-#{team || "spectators"}"
              @turn_scores -> "turn-reveal-score-gains"
              true -> "player-list"
            end
          }>
            <li
              :for={pid <- player_order}
              id={"player-row-#{pid}"}
              class={[
                "game-row",
                !@turn_scores && (pid == @drawer_id or pid in @team_drawers) && "is-drawing",
                !@turn_scores && MapSet.member?(@correct_guesses, pid) && "is-lit",
                @turn_scores && @gains[pid] == @top_gain && "is-lit",
                !Map.get(@players[pid], :connected, true) && "opacity-40"
              ]}
            >
              <.photo player={@players[pid]} />
              <span class="min-w-0 flex-1 truncate" title={@players[pid].name}>
                {@players[pid].name}
              </span>
              <%= cond do %>
                <% !Map.get(@players[pid], :connected, true) -> %>
                  <.icon name={:wifi_off} class="size-4 shrink-0" />
                <% @turn_scores -> %>
                  <.score_gain :if={Map.get(@gains, pid, 0) != 0} gain={@gains[pid]} />
                <% pid == @drawer_id or pid in @team_drawers -> %>
                  <span role="img" aria-label="Drawing">
                    <.icon name={:pencil} class="block size-5" />
                  </span>
                <% MapSet.member?(@correct_guesses, pid) -> %>
                  <span class="sr-only">Guessed the word</span>
                <% true -> %>
              <% end %>
              <strong :if={@teams == %{}}>{@players[pid].score}</strong>
            </li>
          </ul>
        </section>
      </div>
      {render_slot(@inner_block)}
    </aside>
    """
  end

  attr :gain, :integer, required: true

  def score_gain(assigns) do
    ~H"""
    <span class={[
      "shrink-0 font-black tabular-nums",
      @gain > 0 && "text-emerald-700",
      @gain < 0 && "text-red-700"
    ]}>
      {if(@gain > 0, do: "+#{@gain}", else: "#{@gain}")}
    </span>
    """
  end

  attr :player, :map, required: true
  attr :class, :any, default: nil

  def photo(assigns) do
    ~H"""
    <span class={["photo", @class]}>
      <.flamingo_avatar avatar={Map.get(@player, :avatar, %{})} label={"#{@player.name}'s avatar"} />
    </span>
    """
  end

  attr :choices, :list, required: true
  attr :id, :string, required: true
  attr :id_prefix, :string, required: true
  attr :event, :string, required: true

  def word_cards(assigns) do
    longest =
      assigns.choices
      |> Enum.flat_map(&String.split/1)
      |> Enum.map(&String.length/1)
      |> Enum.max()

    assigns = assign(assigns, :longest, longest)

    ~H"""
    <div id={@id} class="word-cards" style={"--longest: #{@longest}"}>
      <button
        :for={{choice, index} <- Enum.with_index(@choices)}
        id={"#{@id_prefix}-#{index}"}
        type="button"
        phx-click={@event}
        phx-value-choice={choice}
      >
        <span class="word-card">{choice}</span>
      </button>
    </div>
    """
  end

  attr :form, :map, required: true
  attr :field, :any, required: true
  attr :id, :string, required: true
  attr :input_id, :string, required: true
  attr :button_id, :string, required: true
  attr :submit, :string, required: true
  attr :placeholder, :string, required: true
  attr :button_label, :string, required: true
  attr :hook, :string, default: nil
  attr :mounted, :any, default: nil
  attr :maxlength, :integer, default: nil
  attr :class, :any, default: "w-96"
  slot :prefix

  def word_submission_form(assigns) do
    ~H"""
    <.form
      for={@form}
      phx-submit={@submit}
      phx-hook={@hook}
      id={@id}
      class={["relative z-10 mx-auto flex max-w-full items-center gap-2", @class]}
    >
      {render_slot(@prefix)}
      <div class="min-w-0 flex-1">
        <.input
          field={@field}
          type="text"
          placeholder={@placeholder}
          autocomplete="off"
          required
          pattern=".*\S.*"
          maxlength={@maxlength}
          phx-mounted={@mounted}
          class="w-full rounded-base border-2 border-border bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
          id={@input_id}
        />
      </div>
      <.button type="submit" variant="default" id={@button_id}>
        {@button_label}
      </.button>
    </.form>
    """
  end

  attr :position_class, :string, required: true
  attr :size_class, :string, default: "h-32 w-32"
  attr :text_class, :string, default: "text-3xl"
  attr :timer_id, :string, required: true
  attr :end_time, :string, default: nil
  attr :fill, :string, default: "#f9a8d4"
  attr :stroke, :string, default: "none"
  attr :stroke_width, :string, default: "0"

  def starburst_timer(assigns) do
    ~H"""
    <div class={@position_class}>
      <div class="relative flex items-center justify-center">
        <svg
          viewBox="0 0 200 200"
          xmlns="http://www.w3.org/2000/svg"
          class={["starburst", @size_class]}
        >
          <path
            d="M96.4,8.1 L96.4,8.1 Q100.0,5.0 103.6,8.1 L120.5,22.7 Q124.1,25.8 128.9,25.4 L151.0,23.5 Q155.8,23.1 156.9,27.8 L162.0,49.5 Q163.1,54.2 167.2,56.7 L186.3,68.1 Q190.4,70.6 188.5,75.0 L179.9,95.6 Q178.0,100.0 179.9,104.4 L188.5,125.0 Q190.4,129.4 186.3,131.9 L167.2,143.3 Q163.1,145.8 162.0,150.5 L156.9,172.2 Q155.8,176.9 151.0,176.5 L128.9,174.6 Q124.1,174.2 120.5,177.3 L103.6,191.9 Q100.0,195.0 96.4,191.9 L79.5,177.3 Q75.9,174.2 71.1,174.6 L49.0,176.5 Q44.2,176.9 43.1,172.2 L38.0,150.5 Q36.9,145.8 32.8,143.3 L13.7,131.9 Q9.6,129.4 11.5,125.0 L20.1,104.4 Q22.0,100.0 20.1,95.6 L11.5,75.0 Q9.6,70.6 13.7,68.1 L32.8,56.7 Q36.9,54.2 38.0,49.5 L43.1,27.8 Q44.2,23.1 49.0,23.5 L71.1,25.4 Q75.9,25.8 79.5,22.7 Z"
            fill={@fill}
            stroke={@stroke}
            stroke-width={@stroke_width}
          />
        </svg>
        <span
          id={@timer_id}
          phx-hook="CountdownTimer"
          phx-update="ignore"
          data-end-time={@end_time}
          class={["absolute font-hero font-black", @text_class]}
          style="font-variant-numeric: tabular-nums; letter-spacing: 0.05em; min-width: 3ch; text-align: center;"
        >
        </span>
      </div>
    </div>
    """
  end

  attr :id, :string, required: true
  attr :is_drawer, :boolean, required: true
  attr :show_toolbar, :boolean, default: false
  attr :palette, :list, default: []
  attr :constraint, :any, default: nil
  attr :spin_started_at, :integer, default: nil
  attr :phase, :any, default: nil
  attr :class, :any, default: nil

  def drawing_canvas(assigns) do
    ~H"""
    <div
      id={@id}
      phx-hook="DrawingCanvas"
      phx-update="ignore"
      data-is-drawer={to_string(@is_drawer)}
      data-show-toolbar={to_string(@show_toolbar)}
      data-constraint={@constraint}
      data-phase={@phase}
      data-spin-started-at={@spin_started_at}
      class={["group/canvas relative flex w-[704px] max-w-full flex-col gap-2", @class]}
    >
      <span
        data-spin-status
        hidden
        role="status"
        class="pointer-events-none absolute inset-x-0 top-3 z-20 mx-auto w-fit rounded-base border-2 border-border bg-yellow-200 px-3 py-1 text-sm font-bold shadow-shadow"
      >
      </span>
      <.box class="drawing-canvas-frame relative z-0 bg-white p-0">
        <canvas
          width="700"
          height="500"
          class={[
            "block aspect-[7/5] w-full bg-white",
            if(@is_drawer, do: "cursor-crosshair", else: "cursor-default")
          ]}
        >
        </canvas>
        <div
          data-vote-flash
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 z-10 opacity-0"
        >
        </div>
      </.box>

      <%= if @show_toolbar do %>
        <.box class="relative z-10 bg-white p-0 group-data-[show-toolbar=false]/canvas:hidden">
          <.drawing_toolbar palette={@palette} />
        </.box>
      <% end %>
    </div>
    """
  end

  attr :palette, :list, required: true

  def drawing_toolbar(assigns) do
    ~H"""
    <div class="flex w-full flex-row items-center justify-between gap-2 p-2">
      <div class="grid grid-cols-13 grid-rows-2 border-2 border-border">
        <button
          :for={color <- @palette}
          data-color={color}
          class="h-7 w-7 cursor-pointer"
          style={"background-color: #{color}"}
        >
        </button>
      </div>

      <.button_group>
        <button
          :for={size <- [6, 9, 15]}
          data-size={size}
          class="flex h-10 w-10 cursor-pointer items-center justify-center border-r-2 border-border last:border-r-0"
        >
          <div
            class="rounded-full bg-black"
            style={"width: #{size * 2}px; height: #{size * 2}px"}
          >
          </div>
        </button>
      </.button_group>

      <.button_group>
        <button
          data-tool="pen"
          class="flex h-10 w-10 cursor-pointer items-center justify-center border-r-2 border-border"
        >
          <.icon name={:paintbrush} class="h-5 w-5" />
        </button>
        <button
          data-tool="fill"
          class="flex h-10 w-10 cursor-pointer items-center justify-center"
        >
          <.icon name={:paint_bucket} class="h-5 w-5" />
        </button>
      </.button_group>

      <div class="flex">
        <button
          data-action="undo"
          class="flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-pink-100"
        >
          <.icon name={:rotate_ccw} class="h-4 w-4" />
        </button>
        <button
          data-action="redo"
          class="flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-pink-100"
        >
          <.icon name={:rotate_cw} class="h-4 w-4" />
        </button>
        <button
          data-action="clear"
          class="flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-pink-100"
        >
          <.icon name={:trash} class="h-4 w-4" />
        </button>
      </div>
    </div>
    """
  end

  attr :id, :string, default: "final-podium"
  slot :inner_block, required: true

  def podium(assigns) do
    ~H"""
    <div class="overflow-x-auto">
      <ol
        id={@id}
        aria-label="Podium"
        class="mx-auto grid w-fit grid-cols-[repeat(3,2.5rem)] items-end pt-16 pb-6 sm:grid-cols-[repeat(3,3rem)]"
      >
        {render_slot(@inner_block)}
      </ol>
    </div>
    """
  end

  attr :rank, :integer, required: true
  attr :label, :any, default: nil

  def podium_step(assigns) do
    assigns = assign_new(assigns, :display_label, fn -> assigns.label || assigns.rank + 1 end)

    ~H"""
    <span
      aria-hidden="true"
      class={[
        "relative z-10 flex h-full w-full items-center justify-center overflow-hidden border-2 border-border text-xl font-black",
        @rank == 0 && "bg-yellow-300 text-yellow-400",
        @rank == 1 && "border-r-0 bg-slate-200 text-slate-300",
        @rank == 2 && "border-l-0 bg-orange-300 text-[#d9a36b]"
      ]}
    >
      <span
        :for={stripe <- 0..11}
        class="podium-stripe pointer-events-none"
        style={"--stripe-index: #{stripe}; --stripe-delay: #{rem(stripe, 3) * 60}ms"}
      >
      </span>
      <span class="relative text-black">{@display_label}</span>
    </span>
    """
  end

  attr :id, :string, required: true

  attr :index, :integer,
    required: true,
    doc: "0 for the middle step, 1 for the left, 2 for the right"

  attr :placement, :integer, required: true
  attr :name, :string, required: true
  attr :score, :any, required: true
  attr :votes, :map, default: %{thumbs_up: 0, thumbs_down: 0}
  attr :votes_id, :string, default: nil
  attr :selected, :boolean, default: nil, doc: "leave out when the place can't be selected"
  attr :rest, :global
  slot :avatar
  slot :inner_block

  def podium_place(assigns) do
    assigns = assign(assigns, :selectable?, assigns.selected != nil)

    ~H"""
    <li
      id={@id}
      value={@placement}
      class={[
        "relative row-start-1",
        @index == 0 && "col-start-2 h-26",
        @index == 1 && "col-start-1 h-16",
        @index == 2 && "col-start-3 h-6"
      ]}
    >
      <.dynamic_tag
        tag_name={if @selectable?, do: "button", else: "div"}
        type={@selectable? && "button"}
        class={[
          "podium-player relative flex h-full w-full items-center justify-center",
          @selectable? &&
            "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500"
        ]}
        data-selected={@selectable? && to_string(@selected)}
        aria-pressed={@selectable? && to_string(@selected)}
        aria-label={@selectable? && "Rank #{@placement}: #{@name}, #{@score} points"}
        {@rest}
      >
        <span class={[
          "absolute bottom-full -mb-2 flex items-center gap-2 px-3 py-2",
          if(@index == 1, do: "right-1/2 -mr-8 flex-row-reverse", else: "left-1/2 -ml-8")
        ]}>
          {render_slot(@avatar)}
          <span class={["final-details", @index == 1 && "justify-end"]}>
            <span class={[
              "podium-player-details relative flex min-w-0 flex-col",
              @index == 1 && "items-end"
            ]}>
              <strong class="max-w-full truncate" title={@name}>{@name}</strong>
              <span class="flex items-center gap-2">
                {@score}<.drawing_votes votes={@votes} id={@votes_id} />
                {render_slot(@inner_block)}
              </span>
            </span>
          </span>
        </span>
        <.podium_step rank={@index} label={@placement} />
      </.dynamic_tag>
    </li>
    """
  end

  attr :placement, :integer, required: true
  attr :score, :any, required: true
  attr :votes, :map, required: true
  attr :votes_id, :string, default: nil
  attr :selected, :boolean, required: true
  attr :class, :any, default: nil
  attr :rest, :global
  slot :inner_block, required: true

  def result_row(assigns) do
    ~H"""
    <button
      type="button"
      class={["final-row", @class]}
      data-selected={to_string(@selected)}
      aria-pressed={to_string(@selected)}
      {@rest}
    >
      <b>{@placement}</b>
      {render_slot(@inner_block)}
      <.drawing_votes votes={@votes} id={@votes_id} />
      <strong>{@score}</strong>
    </button>
    """
  end

  attr :host?, :boolean, required: true

  def lobby_foot(assigns) do
    ~H"""
    <div class="board-foot">
      <.button :if={@host?} id="return-to-lobby" phx-click="return_to_lobby" variant="ghost">
        <.icon name={:arrow_left} class="size-5" /> Back to lobby
      </.button>
      <p :if={!@host?}>Waiting for the host to return to the lobby.</p>
    </div>
    """
  end

  @constraints %{
    "hidden_canvas" => "draw blind",
    "single_stroke" => "one stroke",
    "straight_lines" => "straight lines only",
    "rotating_canvas" => "moving target",
    "mirror" => "mirror mode",
    "big_brush" => "big brush",
    "rainbow_strokes" => "rainbow strokes",
    "fading_ink" => "fading ink",
    "kaleidoscope" => "kaleidoscope"
  }

  def constraint_mode(nil), do: nil
  def constraint_mode(c) when is_atom(c), do: c |> Atom.to_string() |> constraint_mode()
  def constraint_mode(c) when is_binary(c), do: Map.get(@constraints, c)

  attr :votes, :map, required: true
  attr :id, :string, default: nil

  def drawing_votes(assigns) do
    ~H"""
    <span
      :if={@votes.thumbs_up > 0 or @votes.thumbs_down > 0}
      id={@id}
      class="flex shrink-0 items-center gap-2 text-xs font-semibold sm:text-sm"
    >
      <span
        :if={@votes.thumbs_up > 0}
        class="flex items-center gap-1 text-green-700"
        aria-label={"#{@votes.thumbs_up} thumbs up"}
      >
        <.icon name={:thumbs_up} class="h-4 w-4" /> {@votes.thumbs_up}
      </span>
      <span
        :if={@votes.thumbs_down > 0}
        class="flex items-center gap-1 text-red-600"
        aria-label={"#{@votes.thumbs_down} thumbs down"}
      >
        <.icon name={:thumbs_down} class="h-4 w-4" /> {@votes.thumbs_down}
      </span>
    </span>
    """
  end

  attr :id, :string, default: "final-drawings"
  attr :heading_id, :string, default: "final-drawing-word"
  attr :aria_label, :string, required: true
  attr :selected_key, :any, default: nil
  attr :drawing, :map, default: nil
  attr :drawing_index, :integer, required: true
  attr :drawing_count, :integer, required: true
  attr :canvas_id, :string, default: nil
  attr :copy_id, :string, default: nil
  attr :constraint_id, :string, default: nil
  attr :share_url, :string, default: nil
  slot :subtitle

  def drawing_showcase(assigns) do
    assigns =
      assign(
        assigns,
        :constraint_label,
        assigns.drawing && constraint_mode(Map.get(assigns.drawing, :constraint))
      )

    ~H"""
    <div
      id={@id}
      aria-label={@aria_label}
      class="flex min-w-0 flex-col justify-center p-4 sm:p-6"
      phx-hook="FinalDrawingShowcase"
      data-selected-player-id={@selected_key && to_string(@selected_key)}
    >
      <%= if is_nil(@drawing) do %>
        <div id={"#{@id}-empty"} class="bg-white p-6 text-center font-bold text-gray-500">
          No drawings to show
        </div>
      <% else %>
        <div class="w-full">
          <div class="mb-4 grid grid-cols-[3rem_minmax(0,1fr)_3rem] items-center">
            <div class="col-start-2 text-center">
              <h2 id={@heading_id} class="text-2xl font-bold">
                {@drawing.word}
              </h2>
              {render_slot(@subtitle)}
            </div>
            <.button
              id="replay-final-drawing"
              type="button"
              variant="ghost"
              size="icon"
              class="justify-self-end text-black"
              data-replay-final-drawings
              aria-label="Replay drawing"
            >
              <.icon name={:refresh_cw} class="h-5 w-5" />
            </.button>
          </div>
          <div
            id={@canvas_id}
            phx-hook="DrawingCanvas"
            phx-update="ignore"
            data-is-drawer="false"
            data-final-drawing-replay="true"
            data-final-drawing-events={Jason.encode!(@drawing.ops)}
            data-constraint={Map.get(@drawing, :constraint) || ""}
          >
            <canvas width="700" height="500" class="aspect-[7/5] w-full bg-white"></canvas>
          </div>
          <p
            :if={@constraint_label}
            id={@constraint_id}
            class="mt-2 text-center text-sm font-bold text-yellow-600"
          >
            drawn with {@constraint_label}
          </p>
          <nav aria-label="Drawing navigation" class="mt-4 flex items-center justify-center gap-2">
            <.button
              id="previous-final-drawing"
              type="button"
              variant="ghost"
              phx-click="previous_drawing"
              disabled={@drawing_index == 0}
              class="flex items-center gap-1"
              aria-label="Previous drawing"
            >
              <.icon name={:arrow_left} class="h-4 w-4" /> Prev
            </.button>
            <.button
              :if={@share_url}
              id={@copy_id}
              type="button"
              variant="ghost"
              on_confirm_click={JS.dispatch("phx:copy", detail: %{text: @share_url})}
              data-drawing-share-url={@share_url}
            >
              <span class="flex items-center gap-1">
                <.icon name={:copy} class="h-4 w-4" /> Copy
              </span>
            </.button>
            <.button
              id="next-final-drawing"
              type="button"
              variant="ghost"
              phx-click="next_drawing"
              disabled={@drawing_index >= @drawing_count - 1}
              class="flex items-center gap-1"
              aria-label="Next drawing"
            >
              Next <.icon name={:arrow_right} class="h-4 w-4" />
            </.button>
          </nav>
        </div>
      <% end %>
    </div>
    """
  end

  attr :score_history, :list, required: true
  attr :final_players, :map, required: true
  attr :final_player_order, :list, required: true
  attr :teams, :map, required: true

  def score_chart(assigns) do
    frames = [%{} | assigns.score_history]
    steps = length(assigns.score_history)

    entrants =
      if assigns.teams == %{} do
        Enum.map(assigns.final_player_order, &%{key: &1, name: assigns.final_players[&1].name})
      else
        assigns.teams
        |> Map.values()
        |> Enum.uniq()
        |> Enum.sort()
        |> Enum.map(&%{key: &1, name: "Team #{&1}"})
      end
      |> Enum.map(fn entrant ->
        members =
          if assigns.teams == %{},
            do: [entrant.key],
            else: Enum.filter(assigns.final_player_order, &(assigns.teams[&1] == entrant.key))

        avatars = Enum.map(members, &Map.get(assigns.final_players[&1], :avatar, %{}))

        Map.merge(entrant, %{
          avatars: avatars,
          color: Avatar.color(Avatar.normalize(hd(avatars))["body_color"]),
          scores: Enum.map(frames, &Map.get(&1, entrant.key, 0))
        })
      end)

    all = Enum.flat_map(entrants, & &1.scores)
    span = max(Enum.max(all), 1) - min(0, Enum.min(all))
    magnitude = Integer.pow(10, max(0, trunc(:math.log10(span / 4))))
    step = Enum.find([1, 2, 5, 10], &(&1 * magnitude * 4 >= span)) * magnitude
    low = Integer.floor_div(min(0, Enum.min(all)), step) * step
    high = -Integer.floor_div(-max(Enum.max(all), 1), step) * step
    y = fn score -> (high - score) / (high - low) * 100 end
    gap = 100 / max(length(entrants), 8)

    labels =
      entrants
      |> Enum.sort_by(&(-List.last(&1.scores)))
      |> Enum.map_reduce(-gap, fn entrant, previous ->
        top = max(y.(List.last(entrant.scores)), previous + gap)
        {{entrant, top}, top}
      end)
      |> elem(0)
      |> Enum.reverse()
      |> Enum.map_reduce(100 + gap, fn {entrant, top}, below ->
        top = min(top, below - gap)
        {{entrant, top}, top}
      end)
      |> elem(0)
      |> Map.new(fn {entrant, top} -> {entrant.key, top} end)

    assigns =
      assign(assigns,
        entrants:
          Enum.map(entrants, fn entrant ->
            points =
              entrant.scores
              |> Enum.with_index()
              |> Enum.map(fn {score, index} -> {index / steps * 100, y.(score)} end)

            h = 100 / steps

            slopes =
              Enum.map(Enum.chunk_every(points, 2, 1, :discard), fn [{_, a}, {_, b}] ->
                (b - a) / h
              end)

            tangents =
              [hd(slopes)] ++
                Enum.map(Enum.chunk_every(slopes, 2, 1, :discard), fn [a, b] ->
                  if a * b > 0, do: 2 * a * b / (a + b), else: 0
                end) ++ [List.last(slopes)]

            [{x0, y0} | _] = points

            curve =
              points
              |> Enum.zip(tangents)
              |> Enum.chunk_every(2, 1, :discard)
              |> Enum.map_join(" ", fn [{{xa, ya}, ma}, {{xb, yb}, mb}] ->
                "C #{xa + h / 3},#{ya + ma * h / 3} #{xb - h / 3},#{yb - mb * h / 3} #{xb},#{yb}"
              end)

            Map.merge(entrant, %{path: "M #{x0},#{y0} #{curve}", label_top: labels[entrant.key]})
          end),
        zero: if(low < 0, do: y.(0)),
        y_ticks: Enum.map(low..high//step, &{&1, y.(&1)}),
        x_ticks: Enum.map(1..steps, &{&1, &1 / steps * 100, rem(&1, ceil(steps / 10)) == 0}),
        unit: if(assigns.teams == %{}, do: "Turn", else: "Round")
      )

    ~H"""
    <section id="score-chart" class="px-3" aria-label="Scores over time">
      <div class="flex">
        <span class="h-48 shrink-0 rotate-180 text-center text-xs text-gray-600 [writing-mode:vertical-rl]">
          Score
        </span>
        <ol id="score-chart-y-axis" class="relative h-48 w-10 shrink-0 text-xs text-gray-600">
          <li
            :for={{score, top} <- @y_ticks}
            class="absolute right-0 flex -translate-y-1/2 items-center gap-1 tabular-nums"
            style={"top: #{top}%"}
          >
            {score}<span class="h-0.5 w-1.5 bg-border"></span>
          </li>
        </ol>
        <div class="min-w-0 flex-1">
          <div class="score-chart relative h-48 border-b-2 border-l-2 border-border">
            <svg
              :if={@zero}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              class="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <line
                x1="0"
                x2="100"
                y1={@zero}
                y2={@zero}
                stroke="#9ca3af"
                stroke-dasharray="4 4"
                vector-effect="non-scaling-stroke"
              />
            </svg>
            <ol class="pointer-events-none absolute inset-0">
              <li
                :for={entrant <- @entrants}
                id={"score-chart-line-#{entrant.key}"}
                class="score-chart-line absolute inset-0"
                style={"--line: #{entrant.color}"}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  class="absolute inset-0 h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d={entrant.path}
                    fill="none"
                    stroke="transparent"
                    stroke-width="16"
                    pointer-events="stroke"
                    vector-effect="non-scaling-stroke"
                  />
                  <path
                    d={entrant.path}
                    fill="none"
                    stroke="var(--line)"
                    stroke-width="3"
                    stroke-linecap="round"
                    pointer-events="none"
                    vector-effect="non-scaling-stroke"
                  />
                </svg>
                <span
                  id={"score-chart-label-#{entrant.key}"}
                  class="pointer-events-auto absolute left-full ml-2 flex -translate-y-1/2 items-end -space-x-2"
                  style={"top: #{entrant.label_top}%"}
                  title={"#{entrant.name}: #{List.last(entrant.scores)}"}
                >
                  <.flamingo_avatar
                    :for={avatar <- entrant.avatars}
                    avatar={avatar}
                    class="h-6 w-6"
                    label={entrant.name}
                  />
                </span>
              </li>
            </ol>
          </div>
          <ol id="score-chart-x-axis" class="relative h-6 text-xs text-gray-600">
            <li
              :for={{turn, left, labelled?} <- @x_ticks}
              id={"score-chart-tick-#{turn}"}
              class="absolute top-0 flex -translate-x-1/2 flex-col items-center tabular-nums"
              style={"left: #{left}%"}
            >
              <span class="h-1.5 w-0.5 bg-border"></span>
              <span :if={labelled?}>{turn}</span>
            </li>
          </ol>
          <p id="score-chart-unit" class="text-center text-xs text-gray-600">{@unit}</p>
        </div>
        <span class={["ml-2 shrink-0", if(@teams == %{}, do: "w-6", else: "w-14")]}></span>
      </div>
    </section>
    """
  end
end
