defmodule FlamingoWeb.ScribbleLive do
  use FlamingoWeb, :live_view

  alias Flamingo.{DrawingShare, Rooms, Words}
  alias FlamingoWeb.RoomRoute

  @palette ~w(
    #000000 #FFFFFF #C1C1C1 #505050 #EF120B #740A08
    #FF7700 #C23900 #FFE404 #E8A202 #08C202 #00461A
    #00FF91 #04785E #00B2FF #02569E #2220D3 #0E0865
    #A302BA #550069 #DF69A7 #883454 #FFAC8A #CC7C4D
    #A0522D #63300D
  )

  def mount(%{"room_id" => room_id} = _params, _session, socket) do
    {:ok,
     socket
     |> assign(
       room_id: room_id,
       resume_token: nil,
       player_id: nil,
       participation: :active,
       phase: nil,
       players: %{},
       player_order: [],
       final_players: %{},
       final_player_order: [],
       final_drawings: [],
       score_history: [],
       selected_player_id: nil,
       selected_drawing_index: 0,
       host_id: nil,
       drawer_id: nil,
       constraint: nil,
       spin_holder: nil,
       spin_available?: false,
       spin_started_at: nil,
       round_count: 3,
       game_variant: :classic,
       mode: FlamingoWeb.GameModes.default(),
       teams: %{},
       team_scores: %{},
       team_gains: %{},
       team_drawers: [],
       word_picker_id: nil,
       team_finished?: false,
       team_reveals: [],
       can_guess?: false,
       word_choices: nil,
       word_list_label: nil,
       turn_start_time: nil,
       turn_end_time: nil,
       word: nil,
       show_word: false,
       current_round: 0,
       correct_guesses: MapSet.new(),
       drawing_vote: nil,
       revealed_indices: [],
       feed_ids: MapSet.new(),
       guess_form: to_form(%{"guess" => ""}, as: :guess_form),
       score_gains: %{}
     )
     |> stream_configure(:feed, dom_id: &"feed-#{&1.id}")
     |> stream(:feed, [])}
  end

  def handle_params(%{"resume_token" => resume_token}, _uri, socket) do
    room_id = socket.assigns.room_id

    if connected?(socket) do
      case Rooms.connect(room_id, resume_token) do
        {:ok, snapshot} ->
          socket =
            socket
            |> assign(:resume_token, resume_token)
            |> RoomRoute.route(snapshot, &apply_snapshot/2)

          {:noreply, push_event(socket, "play_sound", %{sound: "join"})}

        {:error, _reason} ->
          {:noreply, push_navigate(socket, to: ~p"/")}
      end
    else
      {:noreply, assign(socket, :resume_token, resume_token)}
    end
  end

  def handle_params(_params, _uri, socket) do
    {:noreply, push_navigate(socket, to: ~p"/")}
  end

  defp palette, do: @palette

  attr :player_id, :string, required: true
  attr :host_id, :string, required: true
  attr :final_players, :map, required: true
  attr :final_drawings, :list, required: true
  attr :selected_player_id, :string, default: nil
  attr :selected_drawing_index, :integer, required: true
  attr :teams, :map, default: %{}
  slot :inner_block, required: true

  defp final_results(assigns) do
    selected_drawings =
      drawings_for_player(assigns.final_drawings, assigns.teams, assigns.selected_player_id)

    drawing = Enum.at(selected_drawings, assigns.selected_drawing_index)

    assigns =
      assign(assigns,
        selected_drawings: selected_drawings,
        drawing: drawing,
        share_url: drawing && drawing_share_url(drawing, assigns.final_players),
        artist: drawing && assigns.final_players[drawing.drawer_id]
      )

    ~H"""
    <div class="flex min-h-dvh w-full items-center justify-center p-4 sm:p-8">
      <.card class="grid w-full max-w-6xl overflow-hidden bg-white p-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div
          id="final-leaderboard"
          class="flex min-h-0 min-w-0 flex-col border-b-2 border-border lg:border-r-2 lg:border-b-0"
        >
          <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-4">
            <h2 class="px-4 pt-4 text-3xl font-bold">Results</h2>
            {render_slot(@inner_block)}
          </div>
          <div class="mt-auto border-t-2 border-border">
            <.button
              :if={@player_id == @host_id}
              id="return-to-lobby"
              phx-click="return_to_lobby"
              variant="ghost"
              class="flex w-full items-center justify-start gap-2 rounded-none border-0! px-3! py-2!"
            >
              <.icon name={:arrow_left} class="h-5 w-5" /> Back to lobby
            </.button>
            <p :if={@player_id != @host_id} class="px-3 py-2 text-sm text-gray-600">
              Waiting for the host to return to the lobby.
            </p>
          </div>
        </div>

        <.drawing_showcase
          id="final-drawings"
          heading_id="final-drawing-word"
          aria_label={
            if(@teams == %{}, do: "Selected player's drawings", else: "Selected team's drawings")
          }
          selected_key={@selected_player_id}
          drawing={@drawing}
          drawing_index={@selected_drawing_index}
          drawing_count={length(@selected_drawings)}
          canvas_id={@drawing && "final-drawing-#{@drawing.drawer_id}-round-#{@drawing.round_number}"}
          copy_id={
            @drawing && "copy-final-drawing-#{@drawing.drawer_id}-round-#{@drawing.round_number}"
          }
          constraint_id={
            @drawing &&
              "final-drawing-constraint-#{@drawing.drawer_id}-round-#{@drawing.round_number}"
          }
          share_url={@share_url}
        >
          <:subtitle :if={@teams != %{} && @artist}>
            <p
              id="final-drawing-artist"
              class="mt-1 flex items-center justify-center gap-2 text-sm font-semibold text-gray-600"
            >
              <.flamingo_avatar
                avatar={Map.get(@artist, :avatar, %{})}
                class="h-7 w-7 shrink-0"
                label={"#{@artist.name}'s avatar"}
              />
              <span class="min-w-0 truncate">
                Drawn by <span class="font-bold text-black">{@artist.name}</span>
              </span>
            </p>
          </:subtitle>
        </.drawing_showcase>
      </.card>
    </div>
    """
  end

  attr :final_players, :map, required: true
  attr :final_player_order, :list, required: true
  attr :selected_player_id, :string, default: nil

  defp player_standings(assigns) do
    assigns =
      assign(
        assigns,
        :ranked_players,
        Enum.sort_by(assigns.final_player_order, &(-Map.fetch!(assigns.final_players, &1).score))
      )

    ~H"""
    <div id="final-score-rows" class="w-full">
      <.podium>
        <%= for {pid, idx} <- @ranked_players |> Enum.take(3) |> Enum.with_index() do %>
          <% player = Map.fetch!(@final_players, pid) %>
          <li id={"final-score-row-#{pid}"} value={idx + 1} class={podium_slot_class(idx)}>
            <button
              type="button"
              class="podium-player relative flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500"
              phx-click="select_player"
              phx-value-player-id={pid}
              data-player-id={pid}
              data-selected={to_string(pid == @selected_player_id)}
              aria-pressed={to_string(pid == @selected_player_id)}
              aria-label={"Rank #{idx + 1}: #{player.name}, #{player.score} points"}
            >
              <span class={podium_label_class(idx)}>
                <.flamingo_avatar
                  avatar={Map.get(player, :avatar, %{})}
                  class="h-10 w-10 shrink-0"
                  label={"#{player.name}'s avatar"}
                />
                <.podium_details
                  rank={idx}
                  name={player.name}
                  votes={player}
                  score={player.score}
                  id={pid}
                />
              </span>
              <.podium_step rank={idx} />
            </button>
          </li>
        <% end %>
      </.podium>
      <ol id="final-remaining-players" start="4">
        <%= for {pid, idx} <- @ranked_players |> Enum.drop(3) |> Enum.with_index(3) do %>
          <li
            id={"final-score-row-#{pid}"}
            class={[
              "flex min-w-0 items-center transition-colors",
              pid == @selected_player_id && "bg-pink-100",
              pid != @selected_player_id && "hover:bg-pink-50"
            ]}
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left"
              phx-click="select_player"
              phx-value-player-id={pid}
              data-player-id={pid}
              data-selected={to_string(pid == @selected_player_id)}
              aria-pressed={to_string(pid == @selected_player_id)}
            >
              <span class="text-lg">
                {idx + 1}
              </span>
              <.flamingo_avatar
                avatar={Map.get(Map.get(@final_players, pid), :avatar, %{})}
                class="h-10 w-10 shrink-0"
                label={"#{Map.get(@final_players, pid).name}'s avatar"}
              />
              <span class="min-w-0 flex-1 truncate font-bold">
                {Map.get(@final_players, pid).name}
              </span>
              <.drawing_votes votes={Map.fetch!(@final_players, pid)} id={"final-votes-#{pid}"} />
              <span class="shrink-0 text-pink-500 font-semibold">
                {Map.get(@final_players, pid).score}
              </span>
            </button>
          </li>
        <% end %>
      </ol>
    </div>
    """
  end

  attr :teams, :map, required: true
  attr :team_scores, :map, required: true
  attr :final_players, :map, required: true
  attr :final_player_order, :list, required: true
  attr :selected_player_id, :string, default: nil

  defp team_standings(assigns) do
    ranked_teams =
      assigns.teams
      |> Map.values()
      |> Enum.uniq()
      |> Enum.sort_by(&{-Map.get(assigns.team_scores, &1, 0), &1})
      |> Enum.map(fn team ->
        members = Enum.filter(assigns.final_player_order, &(assigns.teams[&1] == team))

        votes = %{
          thumbs_up: Enum.sum(Enum.map(members, &assigns.final_players[&1].thumbs_up)),
          thumbs_down: Enum.sum(Enum.map(members, &assigns.final_players[&1].thumbs_down))
        }

        %{
          id: team,
          members: members,
          score: Map.get(assigns.team_scores, team, 0),
          votes: votes,
          selected?: assigns.selected_player_id in members
        }
      end)

    assigns = assign(assigns, :ranked_teams, ranked_teams)

    ~H"""
    <div id="final-team-rows" class="w-full">
      <.podium>
        <li
          :for={{team, idx} <- @ranked_teams |> Enum.take(3) |> Enum.with_index()}
          id={"final-team-row-#{team.id}"}
          value={idx + 1}
          class={podium_slot_class(idx)}
        >
          <button
            type="button"
            class="podium-player relative flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500"
            phx-click="select_player"
            phx-value-player-id={hd(team.members)}
            data-team-id={team.id}
            data-selected={to_string(team.selected?)}
            aria-pressed={to_string(team.selected?)}
            aria-label={"Rank #{idx + 1}: Team #{team.id}, #{team.score} points"}
          >
            <span class={podium_label_class(idx)}>
              <.team_avatars team={team} players={@final_players} />
              <.podium_details
                rank={idx}
                name={"Team #{team.id}"}
                votes={team.votes}
                score={team.score}
                id={"team-#{team.id}"}
              />
            </span>
            <.podium_step rank={idx} />
          </button>
        </li>
      </.podium>
      <ol id="final-remaining-teams" start="4">
        <li
          :for={{team, idx} <- @ranked_teams |> Enum.drop(3) |> Enum.with_index(3)}
          id={"final-team-row-#{team.id}"}
          class={[
            "flex min-w-0 items-center transition-colors",
            team.selected? && "bg-pink-100",
            !team.selected? && "hover:bg-pink-50"
          ]}
        >
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-3 py-2 text-left"
            phx-click="select_player"
            phx-value-player-id={hd(team.members)}
            data-team-id={team.id}
            data-selected={to_string(team.selected?)}
            aria-pressed={to_string(team.selected?)}
          >
            <span class="text-lg">{idx + 1}</span>
            <.team_avatars team={team} players={@final_players} />
            <span class="min-w-0 flex-1 truncate font-bold">Team {team.id}</span>
            <.drawing_votes votes={team.votes} id={"final-votes-team-#{team.id}"} />
            <span class="shrink-0 font-semibold text-pink-500">{team.score}</span>
          </button>
        </li>
      </ol>
    </div>
    """
  end

  attr :score_history, :list, required: true
  attr :final_players, :map, required: true
  attr :final_player_order, :list, required: true
  attr :teams, :map, required: true

  defp score_chart(assigns) do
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
          color: Flamingo.Avatar.color(Flamingo.Avatar.normalize(hd(avatars))["body_color"]),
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

  attr :team, :map, required: true
  attr :players, :map, required: true

  defp team_avatars(assigns) do
    ~H"""
    <span class="flex shrink-0 items-end gap-0.5">
      <.flamingo_avatar
        :for={id <- @team.members}
        avatar={Map.get(@players[id], :avatar, %{})}
        class="h-8 w-8"
        label={@players[id].name}
      />
    </span>
    """
  end

  attr :gain, :integer, required: true

  defp score_gain(assigns) do
    ~H"""
    <span class={[
      "shrink-0 font-semibold",
      if(@gain > 0, do: "text-green-700"),
      if(@gain < 0, do: "text-red-600"),
      if(@gain == 0, do: "text-gray-700")
    ]}>
      {if(@gain > 0, do: "+#{@gain}", else: "#{@gain}")}
    </span>
    """
  end

  attr :team_reveals, :list, required: true
  attr :players, :map, required: true
  attr :player_id, :string, default: nil
  attr :current_round, :integer, required: true

  defp team_turn_results(assigns) do
    words = assigns.team_reveals |> Enum.map(& &1.word) |> Enum.uniq()
    assigns = assign(assigns, :shared_word, match?([_], words) && hd(words))

    ~H"""
    <div id="team-turn-results" class="h-full min-h-0 w-full">
      <.box class="h-full overflow-hidden bg-white p-0">
        <ol id="team-turn-drawings" class="flex h-full flex-col gap-3 overflow-y-auto p-3">
          <li
            :for={reveal <- @team_reveals}
            id={"team-turn-card-#{reveal.team}"}
            class="flex min-h-40 flex-1 basis-0 items-center gap-4"
          >
            <div class="aspect-[7/5] h-full max-w-1/2 shrink-0 bg-white">
              <div
                class="h-full"
                id={"team-turn-drawing-#{reveal.team}-round-#{@current_round}"}
                phx-hook="DrawingCanvas"
                phx-update="ignore"
                data-is-drawer="false"
                data-final-drawing-events={Jason.encode!(reveal.ops)}
              >
                <canvas width="700" height="500" class="block h-full w-full bg-white object-contain">
                </canvas>
              </div>
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <span class="truncate text-lg font-black">Team {reveal.team}</span>
              <span
                :if={!@shared_word}
                class="truncate font-hero text-xl leading-none font-black text-pink-400"
              >
                {reveal.word}
              </span>
              <% drawer = @players[reveal.drawer_id] %>
              <div :if={drawer} class="flex items-center gap-2">
                <.flamingo_avatar
                  avatar={Map.get(drawer, :avatar, %{})}
                  class="h-8 w-8 shrink-0"
                  label={"Drawn by #{drawer.name}"}
                />
                <span class="min-w-0 truncate font-semibold">{drawer.name}</span>
                <div id={"team-turn-votes-#{reveal.team}"} class="flex shrink-0 items-center">
                  <.button
                    :for={{vote, icon} <- [{:down, :thumbs_down}, {:up, :thumbs_up}]}
                    id={"team-turn-vote-#{reveal.team}-#{vote}"}
                    type="button"
                    variant="ghost"
                    size="sm"
                    class="drawing-vote flex h-8 w-8 items-center justify-center"
                    phx-click={
                      JS.push("vote_team_drawing")
                      |> JS.transition("drawing-vote-pop",
                        to: "#team-turn-vote-#{reveal.team}-#{vote} svg",
                        time: 280,
                        blocking: false
                      )
                    }
                    phx-value-team={reveal.team}
                    phx-value-vote={vote}
                    disabled={@player_id == reveal.drawer_id}
                    aria-label={"Thumbs #{vote} for Team #{reveal.team}"}
                    aria-pressed={to_string(reveal.vote == vote)}
                  >
                    <.icon name={icon} class="h-5 w-5" />
                  </.button>
                </div>
              </div>
              <span class={[
                "text-xl font-black",
                if(reveal.gain > 0, do: "text-green-700", else: "text-gray-500")
              ]}>
                {if reveal.gain > 0, do: "+#{reveal.gain}", else: "Missed"}
              </span>
            </div>
          </li>
        </ol>
      </.box>
    </div>
    """
  end

  attr :rank, :integer, required: true
  attr :name, :string, required: true
  attr :votes, :map, required: true
  attr :score, :integer, required: true
  attr :id, :string, required: true

  defp podium_details(assigns) do
    ~H"""
    <span class={[
      "flex w-40 min-w-0 items-center text-sm sm:w-46 sm:text-base",
      @rank == 1 && "justify-end text-right"
    ]}>
      <span class="podium-player-details relative flex min-w-0 items-center gap-1 sm:gap-2">
        <span class="min-w-0 truncate font-bold" title={@name}>{@name}</span>
        <.drawing_votes votes={@votes} id={"final-votes-#{@id}"} />
        <span class="shrink-0 font-semibold text-pink-500">{@score}</span>
      </span>
    </span>
    """
  end

  defp constraint_label(:hidden_canvas), do: "Draw blind — your canvas is hidden"
  defp constraint_label(:single_stroke), do: "One stroke — don't lift your pen"
  defp constraint_label(:straight_lines), do: "Straight lines only"
  defp constraint_label(:rotating_canvas), do: "Moving target — the canvas is rotating"
  defp constraint_label(:mirror), do: "Mirror mode — horizontal movement is reversed"
  defp constraint_label(:big_brush), do: "Heavy hands make big brush strokes"
  defp constraint_label(:rainbow_strokes), do: "All the colours of the rainbow"
  defp constraint_label(:fading_ink), do: "Draw fast! Your ink will fade"
  defp constraint_label(:kaleidoscope), do: "Kaleidoscope — every stroke is reflected eight ways"
  defp constraint_label(_constraint), do: nil

  defp winning_player_id(players, player_order) do
    Enum.max_by(player_order, fn pid -> Map.get(players, pid).score end, fn -> nil end)
  end

  defp selected_or_winning_player_id(players, player_order, selected_player_id) do
    if selected_player_id && Map.has_key?(players, selected_player_id) do
      selected_player_id
    else
      winning_player_id(players, player_order)
    end
  end

  # In Teams mode a selection covers every drawing by the selected player's team.
  defp drawings_for_player(final_drawings, teams, player_id) do
    team = Map.get(teams, player_id)

    final_drawings
    |> Enum.filter(&(&1.drawer_id == player_id or (team && teams[&1.drawer_id] == team)))
    |> Enum.sort_by(& &1.round_number)
  end

  defp drawing_share_url(drawing, players) do
    player = Map.fetch!(players, drawing.drawer_id)

    encoded =
      drawing
      |> Map.put(:drawer_name, player.name)
      |> DrawingShare.encode()

    url(~p"/drawing") <> "##{encoded}"
  end

  # Music and the closing countdown play while a timed drawing turn is on.
  defp sync_round_audio(socket) do
    end_time = if socket.assigns.phase == :playing, do: socket.assigns.turn_end_time

    push_event(socket, "sync_round_audio", %{
      music: not is_nil(end_time),
      countdown_end: end_time && DateTime.to_iso8601(end_time)
    })
  end

  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} background="">
      <%= if @phase in [:word_choice, :playing, :turn_reveal] do %>
        <.flamingo_background mode={@mode} />
        <div class="flex min-h-screen w-full items-center justify-center p-6">
          <div class="flex h-[675px] w-full max-w-[1200px] flex-col gap-10">
            <div
              :if={@participation == :spectator}
              id="spectator-notice"
              class="mx-auto -mb-3 flex items-center gap-2 rounded-full border-2 border-pink-300 bg-white px-4 py-2 text-sm font-bold text-pink-700 shadow-sm"
            >
              <.icon name={:eye} class="h-4 w-4" />
              <%= cond do %>
                <% @game_variant != :coop -> %>
                  Spectating this turn
                <% @teams[@player_id] -> %>
                  Your team sits out this round
                <% true -> %>
                  Spectating until the next game
              <% end %>
            </div>
            <.game_header
              word={@word}
              show_word={@show_word or MapSet.member?(@correct_guesses, @player_id)}
              revealed_indices={@revealed_indices}
              turn_start_time={@turn_start_time}
              turn_end_time={@turn_end_time}
              show_timer={@phase == :playing}
            />

            <div class="flex min-h-0 w-full flex-1 flex-row gap-3 pb-1 pr-1">
              <.player_list_panel
                players={@players}
                player_order={@player_order}
                teams={@teams}
                team_scores={@team_scores}
                team_drawers={@team_drawers}
                viewer_id={@player_id}
                drawer_id={@drawer_id}
                correct_guesses={@correct_guesses}
                current_round={@current_round + 1}
                round_count={@round_count}
              />

              <%!-- A stable wrapper lets LiveView swap the phase panel in place; without
                   it the chat box is moved in the DOM, which resets its scroll position --%>
              <div id="scribble-stage" class="flex w-[704px] shrink-0">
                <%= cond do %>
                  <% @phase == :word_choice -> %>
                    <.box class="flex w-full items-center justify-center bg-white">
                      <%= if @player_id == @drawer_id and @participation == :active and @word_choices != [] do %>
                        <div class="relative flex flex-col items-center gap-8">
                          <.starburst_timer
                            position_class="absolute -top-36 -right-16"
                            timer_id="word-choice-timer"
                            end_time={@turn_end_time && DateTime.to_iso8601(@turn_end_time)}
                          />
                          <h2 class="text-3xl font-black">Choose a word</h2>
                          <.word_choice_buttons
                            choices={@word_choices}
                            id="scribble-word-choices"
                            id_prefix="scribble-word-choice"
                            event="select_word"
                          />
                        </div>
                      <% else %>
                        <div class="relative flex flex-col items-center gap-3">
                          <.starburst_timer
                            position_class="absolute -bottom-32 -right-20"
                            size_class="h-28 w-28"
                            text_class="text-2xl"
                            timer_id="word-choice-timer"
                            end_time={@turn_end_time && DateTime.to_iso8601(@turn_end_time)}
                          />
                          <p id="word-picker" class="text-3xl font-black">
                            <span class="font-hero text-[2.5rem] leading-none text-pink-400">{Map.get(@players, @word_picker_id || @drawer_id).name}</span>{" "}is picking a word
                          </p>
                        </div>
                      <% end %>
                    </.box>
                  <% true -> %>
                    <div class="relative flex w-full flex-col gap-4">
                      <div
                        :if={@constraint}
                        id="constraint-banner"
                        class="absolute inset-x-8 -top-5 z-20 flex items-center justify-center"
                      >
                        <span class="border-2 border-border bg-yellow-200 px-4 py-1 font-hero text-lg font-black shadow-shadow">
                          {constraint_label(@constraint)}
                        </span>
                      </div>
                      <%= if @game_variant == :coop and @phase == :turn_reveal do %>
                        <.team_turn_results
                          team_reveals={@team_reveals}
                          players={@players}
                          player_id={@player_id}
                          current_round={@current_round}
                        />
                      <% end %>
                      <%= if (@phase == :turn_reveal and @game_variant != :coop) or (@team_finished? and @phase == :playing) do %>
                        <div
                          id="turn-reveal-overlay"
                          class={[
                            "absolute inset-x-0 top-0 z-10 m-[2px] flex h-[500px] items-center justify-center text-center",
                            if(
                              @constraint == :hidden_canvas and @player_id == @drawer_id and
                                @participation == :active,
                              do: "bg-white/20",
                              else: "bg-white/75 backdrop-blur-[2px]"
                            )
                          ]}
                        >
                          <div class="flex w-full flex-col items-center gap-4 px-6">
                            <div>
                              <p class="text-xl font-black">
                                {if @team_finished? and @phase == :playing,
                                  do: "Waiting for all teams to finish",
                                  else: "The word was"}
                              </p>
                              <p class="font-hero text-5xl leading-none font-black text-pink-400">
                                {@word}
                              </p>
                            </div>
                            <ul
                              id="turn-reveal-score-gains"
                              class="grid w-fit grid-flow-col grid-rows-5 auto-cols-[18rem] gap-x-4 gap-y-1"
                            >
                              <%= for {pid, gain} <- Enum.sort_by(@score_gains, fn {_pid, g} -> -g end) do %>
                                <li
                                  id={"score-gain-row-#{pid}"}
                                  class="flex min-w-0 items-center gap-2 px-3 py-1"
                                >
                                  <.flamingo_avatar
                                    avatar={Map.get(Map.get(@players, pid), :avatar, %{})}
                                    class="h-8 w-8 shrink-0"
                                    label={"#{Map.get(@players, pid).name}'s avatar"}
                                  />
                                  <span class="min-w-0 flex-1 truncate">
                                    {Map.get(@players, pid).name}
                                  </span>
                                  <.score_gain gain={gain} />
                                </li>
                              <% end %>
                              <li
                                :for={
                                  {team, gain} <- Enum.sort_by(@team_gains, fn {t, g} -> {-g, t} end)
                                }
                                id={"team-score-gain-row-#{team}"}
                                class="flex min-w-0 items-center gap-2 px-3 py-1"
                              >
                                <.team_avatars
                                  team={%{members: Enum.filter(@player_order, &(@teams[&1] == team))}}
                                  players={@players}
                                />
                                <span class="min-w-0 flex-1 truncate">Team {team}</span>
                                <.score_gain gain={gain} />
                              </li>
                            </ul>
                            <.starburst_timer
                              position_class=""
                              size_class="h-20 w-20"
                              text_class="text-xl"
                              timer_id="turn-reveal-timer"
                              end_time={@turn_end_time && DateTime.to_iso8601(@turn_end_time)}
                            />
                          </div>
                        </div>
                      <% end %>

                      <.drawing_canvas
                        :if={@game_variant != :coop or @phase != :turn_reveal}
                        id="drawing-canvas"
                        is_drawer={
                          @player_id == @drawer_id and @participation == :active and
                            not @team_finished?
                        }
                        constraint={@constraint}
                        spin_started_at={@spin_started_at}
                        phase={@phase}
                        show_toolbar={
                          @phase == :playing and @player_id == @drawer_id and
                            @participation == :active and not @team_finished?
                        }
                        palette={palette()}
                      />

                      <div
                        :if={@spin_holder == @player_id}
                        id="spin-charge"
                        class="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-yellow-100 px-4 py-2"
                      >
                        <div>
                          <p class="text-sm font-bold">A little last-place mischief</p>
                          <p class="text-xs">One spin this round. Use before guessing correctly.</p>
                        </div>
                        <.button
                          id="use-spin"
                          phx-click="use_spin"
                          disabled={!@spin_available?}
                          size="sm"
                        >
                          <.icon name={:refresh_cw} class="size-4" /> Spin canvas
                        </.button>
                      </div>

                      <%= if (@phase == :playing or (@phase == :turn_reveal and @game_variant != :coop)) and (@can_guess? or (@game_variant == :coop and @participation == :active and @player_id != @drawer_id)) do %>
                        <div
                          id="guess-row"
                          class={[
                            "relative z-10 flex w-full items-center gap-2",
                            @phase == :turn_reveal && "justify-center"
                          ]}
                        >
                          <span :if={@phase == :turn_reveal} class="font-hero text-xl font-bold">
                            Cast your vote
                          </span>
                          <div id="drawing-votes" class="flex shrink-0">
                            <.button
                              :for={{vote, icon} <- [{:down, :thumbs_down}, {:up, :thumbs_up}]}
                              id={"vote-drawing-#{vote}"}
                              type="button"
                              variant="ghost"
                              size="sm"
                              class="drawing-vote flex h-10 w-10 items-center justify-center"
                              data-vote={vote}
                              phx-click={
                                JS.set_attribute({"aria-pressed", "false"},
                                  to: "#drawing-votes button"
                                )
                                |> JS.set_attribute({"aria-pressed", "true"})
                                |> JS.push("vote_drawing")
                                |> JS.transition("drawing-vote-pop",
                                  to: "#vote-drawing-#{vote} svg",
                                  time: 280,
                                  blocking: false
                                )
                              }
                              phx-value-vote={vote}
                              aria-label={"Thumbs #{vote}"}
                              aria-pressed={to_string(@drawing_vote == vote)}
                            >
                              <.icon name={icon} class="h-5 w-5" />
                            </.button>
                          </div>
                          <%= if @phase == :playing and not @team_finished? do %>
                            <%= if MapSet.member?(@correct_guesses, @player_id) do %>
                              <.box class="min-w-0 flex-1 bg-green-100 p-3 text-center font-bold text-green-800">
                                You guessed it!
                              </.box>
                            <% else %>
                              <.word_submission_form
                                form={@guess_form}
                                field={@guess_form[:guess]}
                                id="guess-form"
                                input_id="guess-input"
                                button_id="guess-button"
                                submit="guess"
                                placeholder="Type your guess..."
                                button_label="Guess"
                                class="min-w-0 flex-1"
                                hook="FlamingoWeb.ScribbleLive.GuessForm"
                                mounted={JS.focus()}
                              >
                                <:prefix>
                                  <span
                                    id="guess-letter-count"
                                    class="absolute left-0 top-full mt-1 font-hero text-sm leading-none font-medium text-black"
                                  >
                                  </span>
                                </:prefix>
                              </.word_submission_form>
                            <% end %>
                          <% end %>
                        </div>
                      <% end %>
                    </div>
                <% end %>
              </div>

              <.box class="relative z-10 flex min-h-0 w-full flex-1 flex-col bg-white p-0">
                <p
                  :if={@word_list_label}
                  id="word-list-label"
                  class="absolute -top-8 right-1 whitespace-nowrap text-xl leading-none font-black text-black"
                >
                  {@word_list_label}
                </p>
                <%!-- column-reverse anchors the scroll position to the bottom, so the
                     browser keeps the newest message in view without any JS --%>
                <div class="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
                  <div id="game-feed" phx-update="stream" class="mb-auto flex flex-col">
                    <p
                      :for={{dom_id, entry} <- @streams.feed}
                      id={dom_id}
                      class={[
                        "p-1 text-xs",
                        entry.kind == :system && "font-semibold text-pink-600",
                        entry.kind == :correct && "font-semibold text-green-600",
                        entry.kind == :like && "font-semibold text-emerald-600",
                        entry.kind == :dislike && "font-semibold text-red-600",
                        entry.kind == :close && "font-semibold text-amber-600",
                        entry.kind == :guess && "text-foreground",
                        entry.kind == :info && "text-gray-500"
                      ]}
                    >
                      {entry.text}
                    </p>
                  </div>
                </div>
              </.box>
            </div>
          </div>
        </div>
      <% end %>
      <%= if @phase == :game_ended do %>
        <.flamingo_background mode={@mode} />
        <% selected_player_id =
          selected_or_winning_player_id(
            @final_players,
            @final_player_order,
            @selected_player_id
          ) %>
        <.final_results
          player_id={@player_id}
          host_id={@host_id}
          final_players={@final_players}
          final_drawings={@final_drawings}
          selected_player_id={selected_player_id}
          selected_drawing_index={@selected_drawing_index}
          teams={if(@game_variant == :coop, do: @teams, else: %{})}
        >
          <%= if @game_variant == :coop do %>
            <.team_standings
              teams={@teams}
              team_scores={@team_scores}
              final_players={@final_players}
              final_player_order={@final_player_order}
              selected_player_id={selected_player_id}
            />
          <% else %>
            <.player_standings
              final_players={@final_players}
              final_player_order={@final_player_order}
              selected_player_id={selected_player_id}
            />
          <% end %>
          <.score_chart
            :if={@score_history != []}
            score_history={@score_history}
            final_players={@final_players}
            final_player_order={@final_player_order}
            teams={if(@game_variant == :coop, do: @teams, else: %{})}
          />
        </.final_results>
      <% end %>

      <.clipboard_handler />
      <script :type={Phoenix.LiveView.ColocatedHook} name=".GuessForm">
        export default {
          mounted() {
            const input = this.el.querySelector("#guess-input")
            const count = this.el.querySelector("#guess-letter-count")
            const formatCount = (text) => {
              if (!text.trim()) return ""

              return text
                .trim()
                .split(" ")
                .map((word) => Array.from(word).length)
                .join(" ")
            }
            const update = () => {
              count.textContent = formatCount(input.value)
            }

            update()
            input.focus()
            input.addEventListener("input", update)
            this.el.addEventListener("submit", () => {
              // Let LiveView serialize the submitted value before clearing the visible input.
              setTimeout(() => {
                this.el.reset()
                update()
                input.focus()
              }, 0)
            })
          }
        }
      </script>
    </Layouts.app>
    """
  end

  def handle_event("return_to_lobby", _params, socket) do
    case Rooms.return_to_lobby(socket.assigns.room_id) do
      :ok ->
        {:noreply, socket}

      {:error, reason} ->
        {:noreply, put_flash(socket, :error, "Cannot return to lobby: #{reason}")}
    end
  end

  def handle_event("select_word", %{"choice" => word}, socket) do
    Rooms.select_word(socket.assigns.room_id, word)
    {:noreply, socket}
  end

  def handle_event("draw_event", event, socket) do
    Rooms.draw_event(socket.assigns.room_id, event)
    {:noreply, socket}
  end

  def handle_event("use_spin", _params, socket) do
    case Rooms.command(socket.assigns.room_id, :use_spin) do
      :ok -> {:noreply, socket}
      {:error, _} -> {:noreply, put_flash(socket, :error, "Spin isn't available this turn.")}
    end
  end

  def handle_event("vote_drawing", %{"vote" => vote}, socket) when vote in ["up", "down"] do
    Rooms.command(socket.assigns.room_id, {:vote_drawing, if(vote == "up", do: :up, else: :down)})
    {:noreply, socket}
  end

  def handle_event("vote_team_drawing", %{"team" => team, "vote" => vote}, socket)
      when vote in ["up", "down"] do
    with {team, ""} <- Integer.parse(team) do
      Rooms.command(
        socket.assigns.room_id,
        {:vote_drawing, team, if(vote == "up", do: :up, else: :down)}
      )
    end

    {:noreply, socket}
  end

  def handle_event("guess", %{"guess_form" => %{"guess" => text}}, socket) do
    socket =
      case Rooms.guess(socket.assigns.room_id, text) do
        :incorrect -> push_event(socket, "play_sound", %{sound: "wrongGuess"})
        _result -> socket
      end

    {:noreply, socket}
  end

  def handle_event("select_player", %{"player-id" => player_id}, socket) do
    {:noreply, assign(socket, selected_player_id: player_id, selected_drawing_index: 0)}
  end

  def handle_event("previous_drawing", _params, socket) do
    {:noreply, update(socket, :selected_drawing_index, &max(&1 - 1, 0))}
  end

  def handle_event("next_drawing", _params, socket) do
    assigns = socket.assigns

    player_id =
      selected_or_winning_player_id(
        assigns.final_players,
        assigns.final_player_order,
        assigns.selected_player_id
      )

    drawings = drawings_for_player(assigns.final_drawings, assigns.teams, player_id)
    last_index = max(length(drawings) - 1, 0)
    {:noreply, update(socket, :selected_drawing_index, &min(&1 + 1, last_index))}
  end

  def handle_info({:room_snapshot, snapshot}, socket) do
    {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}
  end

  def handle_info({:draw_event, event}, socket) do
    {:noreply, push_event(socket, "draw_event", event)}
  end

  defp apply_snapshot(socket, snapshot) do
    initial? = is_nil(socket.assigns.player_id)
    old_phase = socket.assigns.phase
    old_turn_end_time = socket.assigns.turn_end_time
    old_count = map_size(socket.assigns.players)
    old_feed_ids = socket.assigns.feed_ids
    # The feed only grows during a game, so append new entries instead of
    # resetting the stream, which would empty the container and lose its scroll.
    new_feed = Enum.reject(snapshot.feed, &MapSet.member?(old_feed_ids, &1.id))
    newly_correct = MapSet.difference(snapshot.correct_guesses, socket.assigns.correct_guesses)
    game_ended? = snapshot.phase == :game_ended

    final_players = if game_ended?, do: snapshot.final_players, else: %{}
    final_player_order = if game_ended?, do: snapshot.final_player_order, else: []
    final_drawings = if game_ended?, do: snapshot.final_drawings, else: []

    socket =
      socket
      |> assign(
        player_id: snapshot.viewer_id,
        participation: snapshot.participation,
        phase: snapshot.phase,
        players: snapshot.players,
        player_order: snapshot.player_order,
        host_id: snapshot.host_id,
        drawer_id: snapshot.drawer_id,
        final_players: final_players,
        final_player_order: final_player_order,
        final_drawings: final_drawings,
        score_history: if(game_ended?, do: snapshot.score_history, else: []),
        selected_player_id:
          if(game_ended?,
            do:
              selected_or_winning_player_id(
                final_players,
                final_player_order,
                socket.assigns.selected_player_id
              ),
            else: nil
          ),
        round_count: snapshot.round_count,
        game_variant: snapshot.game_variant,
        mode: FlamingoWeb.GameModes.get(snapshot.game_mode),
        teams: snapshot.teams,
        team_scores: Map.get(snapshot, :team_scores, %{}),
        team_gains: Map.get(snapshot, :team_gains, %{}),
        team_drawers: Map.get(snapshot, :team_drawers, []),
        word_picker_id: Map.get(snapshot, :word_picker_id),
        team_finished?: Map.get(snapshot, :team_finished?, false),
        team_reveals: Map.get(snapshot, :team_reveals, []),
        can_guess?: snapshot.can_guess?,
        constraint: snapshot.constraint,
        spin_holder: snapshot.spin_holder,
        spin_available?: snapshot.spin_available?,
        spin_started_at: snapshot.spin_started_at,
        current_round: snapshot.current_round,
        word_choices: snapshot.word_choices,
        word_list_label:
          if(snapshot.word_list != :default,
            do:
              Enum.find_value(Words.word_list_options(), fn {label, id} ->
                if id == snapshot.word_list, do: label
              end)
          ),
        turn_start_time: snapshot.turn_start_time,
        turn_end_time: snapshot.turn_end_time,
        word: snapshot.word,
        show_word: snapshot.word_visible?,
        correct_guesses: snapshot.correct_guesses,
        drawing_vote: snapshot.drawing_vote,
        revealed_indices: snapshot.revealed_indices,
        feed_ids: MapSet.new(snapshot.feed, & &1.id),
        score_gains: snapshot.score_gains
      )

    socket = stream(socket, :feed, new_feed)

    socket =
      if snapshot.turn_end_time && snapshot.phase in [:word_choice, :playing, :turn_reveal] &&
           (initial? || old_phase != snapshot.phase || old_turn_end_time != snapshot.turn_end_time) do
        push_event(socket, "set_timer", %{
          start_time: DateTime.to_iso8601(snapshot.turn_start_time),
          end_time: DateTime.to_iso8601(snapshot.turn_end_time)
        })
      else
        socket
      end

    drawing_visible? = snapshot.phase in [:playing, :turn_reveal]
    drawing_was_visible? = old_phase in [:playing, :turn_reveal]

    socket =
      if not initial? and drawing_visible? do
        Enum.reduce(new_feed, socket, fn entry, socket ->
          if entry.kind in [:like, :dislike] and Map.get(entry, :own_drawing?, true) do
            push_event(socket, "drawing_vote", %{
              vote: if(entry.kind == :like, do: "up", else: "down")
            })
          else
            socket
          end
        end)
      else
        socket
      end

    socket =
      if drawing_visible? && (initial? || not drawing_was_visible?) do
        push_event(socket, "drawing_state", %{
          events: snapshot.current_drawing,
          server_now: System.system_time(:millisecond)
        })
      else
        socket
      end

    socket =
      if initial? or old_phase != snapshot.phase, do: sync_round_audio(socket), else: socket

    socket =
      if not initial? and snapshot.phase != :game_ended and map_size(snapshot.players) > old_count,
        do: push_event(socket, "play_sound", %{sound: "join"}),
        else: socket

    case if(initial?, do: [], else: MapSet.to_list(newly_correct)) do
      [player_id | _] ->
        sound = if player_id == snapshot.viewer_id, do: "correctGuess", else: "otherPlayerCorrect"
        push_event(socket, "play_sound", %{sound: sound})

      [] ->
        socket
    end
  end
end
