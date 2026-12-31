defmodule FlamingoWeb.GameResultLive do
  use FlamingoWeb, :live_view

  import FlamingoWeb.GameHistoryComponents

  alias Flamingo.{DrawingShare, GameHistory, SavedLobbies}
  alias FlamingoWeb.GameModes

  def mount(%{"saved_lobby_name" => name, "id" => game_id} = params, _session, socket) do
    with %{} = saved_lobby <- SavedLobbies.get_saved_lobby_by_name(name) || :missing_lobby,
         %{} = game <-
           GameHistory.get_game(saved_lobby.id, game_id) || {:missing_game, saved_lobby} do
      {:ok, socket |> assign_game(saved_lobby, game) |> assign_back(params)}
    else
      :missing_lobby ->
        {:ok,
         socket
         |> put_flash(:error, "That saved lobby doesn't exist.")
         |> push_navigate(to: ~p"/")}

      {:missing_game, saved_lobby} ->
        {:ok,
         socket
         |> put_flash(:error, "That game doesn't exist in this lobby.")
         |> push_navigate(to: ~p"/saved-lobby/#{saved_lobby.name}/history")}
    end
  end

  defp assign_back(%{assigns: %{saved_lobby: %{name: name}}} = socket, params) do
    mode = parse_mode_filter(params["mode"])
    history_path = ~p"/saved-lobby/#{name}/history?#{if mode, do: %{mode: mode}, else: %{}}"

    back =
      if params["from"] == "lobby",
        do: %{path: ~p"/saved-lobby/#{name}", label: name},
        else: %{path: history_path, label: "history"}

    assign(socket, history_path: history_path, back: back)
  end

  defp assign_game(socket, saved_lobby, game) do
    players_by_id = Map.new(game.players, &{&1.id, &1})

    drawings =
      Enum.map(game.drawings, fn drawing ->
        drawer = players_by_id[drawing.drawer_id]

        ops =
          case DrawingShare.decode_ops(drawing.payload) do
            {:ok, decoded} -> decoded
            _ -> []
          end

        share_payload =
          if drawer && former_player?(drawer) do
            DrawingShare.encode(%{
              drawer_name: "Former player",
              word: drawing.word,
              round_number: drawing.round_number,
              constraint: drawing.constraint,
              ops: ops
            })
          else
            drawing.payload
          end

        %{
          id: drawing.id,
          drawer_id: drawing.drawer_id,
          round_number: drawing.round_number,
          word: drawing.word,
          constraint: drawing.constraint,
          thumbs_up: drawing.thumbs_up,
          thumbs_down: drawing.thumbs_down,
          ops: ops,
          share_url: url(~p"/drawing") <> "##{share_payload}"
        }
      end)

    votes_by_player =
      Enum.reduce(drawings, %{}, fn d, acc ->
        Map.update(
          acc,
          d.drawer_id,
          %{thumbs_up: d.thumbs_up, thumbs_down: d.thumbs_down},
          fn prev ->
            %{
              thumbs_up: prev.thumbs_up + d.thumbs_up,
              thumbs_down: prev.thumbs_down + d.thumbs_down
            }
          end
        )
      end)

    teams =
      if game.mode == :coop, do: build_teams(game.players, drawings, votes_by_player), else: []

    drawing_counts = Enum.frequencies_by(drawings, & &1.drawer_id)

    selected_key =
      case game.mode do
        :spellslingers ->
          nil

        :coop ->
          team = Enum.find(teams, &(&1.drawings_count > 0)) || List.first(teams)
          team && team.team

        _ ->
          player =
            Enum.find(game.players, &(Map.get(drawing_counts, &1.id, 0) > 0)) ||
              List.first(game.players)

          player && player.id
      end

    placed = Enum.reject(game.players, &is_nil(&1.placement))
    chart_key = if game.mode == :coop, do: & &1.team, else: & &1.id

    score_history =
      if placed != [] and Enum.all?(placed, & &1.score_history) do
        placed
        |> Enum.map(fn player -> Enum.map(player.score_history, &{chart_key.(player), &1}) end)
        |> Enum.zip_with(&Map.new/1)
      else
        []
      end

    assign(socket,
      saved_lobby: saved_lobby,
      game: game,
      score_history: score_history,
      chart_players:
        Map.new(placed, &{&1.id, %{name: &1.name, avatar: (&1.user && &1.user.avatar) || %{}}}),
      chart_player_order: Enum.map(placed, & &1.id),
      chart_teams: if(game.mode == :coop, do: Map.new(placed, &{&1.id, &1.team}), else: %{}),
      mode_mod: GameModes.get(game.mode),
      players_by_id: players_by_id,
      votes_by_player: votes_by_player,
      drawings: drawings,
      teams: teams,
      selected_key: selected_key,
      selected_drawing_index: 0
    )
  end

  defp build_teams(players, drawings, votes_by_player) do
    team_by_player = Map.new(players, &{&1.id, &1.team})
    counts = drawings |> Enum.map(&team_by_player[&1.drawer_id]) |> Enum.frequencies()

    players
    |> Enum.group_by(& &1.team)
    |> Enum.map(fn {team, members} ->
      votes =
        Enum.reduce(members, %{thumbs_up: 0, thumbs_down: 0}, fn m, acc ->
          v = Map.get(votes_by_player, m.id, %{thumbs_up: 0, thumbs_down: 0})
          %{thumbs_up: acc.thumbs_up + v.thumbs_up, thumbs_down: acc.thumbs_down + v.thumbs_down}
        end)

      %{
        team: team,
        placement:
          members |> Enum.map(& &1.placement) |> Enum.reject(&is_nil/1) |> Enum.min(fn -> nil end),
        score: members |> Enum.map(& &1.score) |> Enum.reject(&is_nil/1) |> List.first(),
        members: Enum.sort_by(members, &{is_nil(&1.placement), &1.name}),
        votes: votes,
        drawings_count: Map.get(counts, team, 0)
      }
    end)
    |> Enum.sort_by(&{is_nil(&1.placement), &1.placement, -(&1.score || 0), &1.team})
  end

  def handle_event("select_player", %{"id" => player_id}, socket) do
    if Map.has_key?(socket.assigns.players_by_id, player_id),
      do: {:noreply, assign(socket, selected_key: player_id, selected_drawing_index: 0)},
      else: {:noreply, socket}
  end

  def handle_event("select_team", %{"team" => team_param}, socket) when is_binary(team_param) do
    case Integer.parse(team_param) do
      {team, ""} ->
        if Enum.any?(socket.assigns.teams, &(&1.team == team)),
          do: {:noreply, assign(socket, selected_key: team, selected_drawing_index: 0)},
          else: {:noreply, socket}

      _ ->
        {:noreply, socket}
    end
  end

  def handle_event("select_team", _params, socket), do: {:noreply, socket}

  def handle_event("previous_drawing", _params, socket) do
    {:noreply,
     assign(socket, :selected_drawing_index, max(socket.assigns.selected_drawing_index - 1, 0))}
  end

  def handle_event("next_drawing", _params, socket) do
    max_index = max(length(selected_drawings(socket.assigns)) - 1, 0)

    {:noreply,
     assign(
       socket,
       :selected_drawing_index,
       min(socket.assigns.selected_drawing_index + 1, max_index)
     )}
  end

  defp selected_drawings(%{game: %{mode: :spellslingers}}), do: []

  defp selected_drawings(%{
         game: %{mode: :coop, players: players},
         drawings: drawings,
         selected_key: team
       }) do
    team_ids = players |> Enum.filter(&(&1.team == team)) |> MapSet.new(& &1.id)
    Enum.filter(drawings, &MapSet.member?(team_ids, &1.drawer_id))
  end

  defp selected_drawings(%{drawings: drawings, selected_key: player_id}) do
    Enum.filter(drawings, &(&1.drawer_id == player_id))
  end

  def render(assigns) do
    visible_drawings = selected_drawings(assigns)
    drawing = Enum.at(visible_drawings, assigns.selected_drawing_index)

    arena =
      if assigns.game.mode == :spellslingers,
        do: map_name(assigns.game.spellslingers_result && assigns.game.spellslingers_result.map)

    assigns =
      assign(assigns,
        arena: arena,
        visible_drawings: visible_drawings,
        drawing: drawing,
        row_count:
          if(assigns.game.mode == :coop,
            do: length(assigns.teams) + Enum.count(assigns.teams, &(length(&1.members) > 2)),
            else: max(length(assigns.game.players) - 3, 0)
          )
      )

    ~H"""
    <Layouts.app
      flash={@flash}
      current_scope={@current_scope}
      background={["grid-background", @mode_mod.theme().lobby]}
      show_sound_controls={false}
    >
      <div class="scribble-game history relative">
        <div class="history-trail">
          <.breadcrumb id="game-breadcrumb">
            <:item navigate={~p"/"}>
              <span class="flex items-center gap-1.5">
                <.icon name={:house} class="size-4" /><span class="max-sm:sr-only">Home</span>
              </span>
            </:item>
            <:item navigate={~p"/saved-lobby/#{@saved_lobby.name}"}>{@saved_lobby.name}</:item>
            <:item navigate={@history_path}>Game history</:item>
            <:item>{@mode_mod.title()}</:item>
          </.breadcrumb>
        </div>

        <%= if @game.mode == :spellslingers do %>
          <.spellslingers_results
            game={@game}
            arena={@arena}
            back={@back}
          />
        <% else %>
          <div class="game-results">
            <div id="game-final-scores" style={"--rows: #{@row_count}"}>
              <div class="final-standings">
                <div class="flex items-baseline justify-between gap-3 pr-5">
                  <h1 id="game-result-heading">Results</h1>
                  <.finished_at game={@game} />
                </div>
                <.team_standings
                  :if={@game.mode == :coop}
                  teams={@teams}
                  selected_team={@selected_key}
                />
                <.player_standings
                  :if={@game.mode != :coop}
                  players={@game.players}
                  votes_by_player={@votes_by_player}
                  selected_player_id={@selected_key}
                />
              </div>
              <div :if={@score_history != []} class="final-chart">
                <.score_chart
                  score_history={@score_history}
                  final_players={@chart_players}
                  final_player_order={@chart_player_order}
                  teams={@chart_teams}
                />
              </div>
              <.result_foot back={@back} />
            </div>

            <.drawing_showcase
              id="game-drawings"
              heading_id="game-drawings-heading"
              aria_label={
                if(@game.mode == :coop,
                  do: "Selected team's drawings",
                  else: "Selected player's drawings"
                )
              }
              selected_key={@selected_key}
              drawing={@drawing}
              drawing_index={@selected_drawing_index}
              drawing_count={length(@visible_drawings)}
              canvas_id={@drawing && "history-drawing-#{@drawing.id}"}
              copy_id={@drawing && "share-drawing-#{@drawing.id}"}
              constraint_id={@drawing && "final-drawing-constraint-#{@drawing.id}"}
              share_url={@drawing && @drawing.share_url}
            />
          </div>
        <% end %>
        <Layouts.sound_volume class="game-sound" slider_class="w-24" />
        <Layouts.account_menu current_scope={@current_scope} />
      </div>

      <.clipboard_handler />
    </Layouts.app>
    """
  end

  attr :game, :map, required: true

  defp finished_at(assigns) do
    ~H"""
    <time
      id="game-finished-at"
      datetime={DateTime.to_iso8601(@game.finished_at)}
      class="text-sm font-semibold"
    >
      {format_date(@game.finished_at, :full)}
    </time>
    """
  end

  attr :back, :map, required: true

  defp result_foot(assigns) do
    ~H"""
    <div class="final-foot">
      <.button
        id="game-back"
        navigate={@back.path}
        variant="ghost"
      >
        <.icon name={:arrow_left} class="size-5" /> Back to {@back.label}
      </.button>
    </div>
    """
  end

  attr :players, :list, required: true
  attr :votes_by_player, :map, required: true
  attr :selected_player_id, :string, default: nil

  defp player_standings(assigns) do
    {placed, departed} = Enum.split_with(assigns.players, &(not is_nil(&1.placement)))

    assigns =
      assign(assigns,
        podium_players: Enum.take(placed, 3),
        remaining_players: Enum.drop(placed, 3) ++ departed
      )

    ~H"""
    <div id="game-score-list" class="w-full">
      <.podium :if={@podium_players != []}>
        <li
          :for={{player, idx} <- Enum.with_index(@podium_players)}
          id={"game-player-row-#{player.id}"}
          value={player.placement}
          class={podium_slot_class(idx)}
        >
          <% selected? = player.id == @selected_player_id %>
          <% votes = Map.get(@votes_by_player, player.id, %{thumbs_up: 0, thumbs_down: 0}) %>
          <button
            type="button"
            class="podium-player relative flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500"
            phx-click="select_player"
            phx-value-id={player.id}
            data-player-id={player.id}
            data-selected={to_string(selected?)}
            aria-pressed={to_string(selected?)}
            aria-label={"Rank #{player.placement}: #{player.name}, #{format_score(player.score)} points"}
          >
            <span class={podium_label_class(idx)}>
              <.flamingo_avatar
                :if={player.user_id}
                avatar={(player.user && player.user.avatar) || %{}}
                class="shrink-0"
                label={"#{player.name}'s avatar"}
              />
              <.podium_details
                rank={idx}
                name={player.name}
                votes={votes}
                score={format_score(player.score)}
              >
                <.badge :if={guest?(player)} class="max-sm:hidden">Guest</.badge>
              </.podium_details>
            </span>
            <.podium_step rank={idx} label={player.placement} />
          </button>
        </li>
      </.podium>

      <ol :if={@remaining_players != []} id="final-remaining-players" start="4">
        <li
          :for={player <- @remaining_players}
          id={"game-player-row-#{player.id}"}
        >
          <button
            type="button"
            class="final-row"
            phx-click="select_player"
            phx-value-id={player.id}
            data-player-id={player.id}
            data-selected={to_string(player.id == @selected_player_id)}
            aria-pressed={to_string(player.id == @selected_player_id)}
          >
            <b>{player.placement}</b>
            <span class="flex min-w-0 flex-1 items-center gap-2.5">
              <.player_identity player={player} />
            </span>
            <.drawing_votes votes={
              Map.get(@votes_by_player, player.id, %{thumbs_up: 0, thumbs_down: 0})
            } />
            <strong>{format_score(player.score)}</strong>
          </button>
        </li>
      </ol>
    </div>
    """
  end

  attr :teams, :list, required: true
  attr :selected_team, :integer, default: nil

  defp team_standings(assigns) do
    podium_teams =
      assigns.teams
      |> Enum.reject(&is_nil(&1.placement))
      |> Enum.take(3)

    assigns = assign(assigns, :podium_teams, podium_teams)

    ~H"""
    <div id="game-score-list" class="w-full">
      <.podium :if={@podium_teams != []}>
        <li
          :for={{team, idx} <- Enum.with_index(@podium_teams)}
          id={"game-team-row-#{team.team}"}
          value={team.placement}
          class={podium_slot_class(idx)}
        >
          <% selected? = team.team == @selected_team %>
          <button
            type="button"
            class="podium-player relative flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-500"
            phx-click="select_team"
            phx-value-team={team.team}
            data-team-id={team.team}
            data-selected={to_string(selected?)}
            aria-pressed={to_string(selected?)}
            aria-label={"Rank #{team.placement}: Team #{team.team}, #{format_score(team.score)} points"}
          >
            <span class={podium_label_class(idx)}>
              <span
                :if={Enum.any?(team.members, & &1.user_id)}
                class="flex shrink-0 items-end gap-0.5"
              >
                <.flamingo_avatar
                  :for={m <- team.members}
                  :if={m.user_id}
                  avatar={(m.user && m.user.avatar) || %{}}
                  class="h-8 w-8"
                  label={"#{m.name}'s avatar"}
                />
              </span>
              <.podium_details
                rank={idx}
                name={"Team #{team.team}"}
                votes={team.votes}
                score={format_score(team.score)}
              />
            </span>
            <.podium_step rank={idx} label={team.placement} />
          </button>
        </li>
      </.podium>

      <ul>
        <li :for={team <- @teams} id={"game-team-roster-#{team.team}"}>
          <button
            type="button"
            class="final-row team-row"
            phx-click="select_team"
            phx-value-team={team.team}
            data-team-id={team.team}
            data-selected={to_string(team.team == @selected_team)}
            aria-pressed={to_string(team.team == @selected_team)}
          >
            <b>{team.placement}</b>
            <span class="font-black">Team {team.team}</span>
            <span class="team-members flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <span
                :for={member <- team.members}
                id={"game-player-row-#{member.id}"}
                class="inline-flex min-w-0 items-center gap-1.5"
              >
                <.player_identity player={member} />
              </span>
            </span>
            <.drawing_votes votes={team.votes} />
            <strong>{format_score(team.score)}</strong>
          </button>
        </li>
      </ul>
    </div>
    """
  end

  attr :game, :map, required: true
  attr :arena, :string, default: nil
  attr :back, :map, required: true

  defp spellslingers_results(assigns) do
    winners = Enum.filter(assigns.game.players, &(&1.placement == 1))

    headline =
      case winners do
        [w] -> "#{w.name} won!"
        [_ | _] = many -> "#{Enum.map_join(many, " & ", & &1.name)} tied!"
        [] -> "Everyone fell!"
      end

    assigns =
      assign(assigns,
        headline: headline,
        has_winner?: winners != [],
        theme: GameModes.get(:spellslingers).theme()
      )

    ~H"""
    <section id="game-final-scores" class="history-board">
      <div class="p-6">
        <div class="mb-5 flex flex-col items-center text-center">
          <div class={[
            "mb-3 flex size-14 items-center justify-center rounded-full border-2 border-border",
            if(@has_winner?, do: @theme.selected, else: "bg-gray-200")
          ]}>
            <.icon name={if @has_winner?, do: :trophy, else: :skull} class="size-7" />
          </div>
          <h1 id="spellslingers-headline">{@headline}</h1>
          <p :if={@arena} class="text-xl font-semibold">{@arena}</p>
          <.finished_at game={@game} />
        </div>

        <ol id="game-score-list" class="-mx-2 space-y-1">
          <li
            :for={player <- @game.players}
            id={"game-player-row-#{player.id}"}
            class={[
              "flex items-center gap-3 h-12 rounded-xl px-3 text-xl",
              player.placement == 1 && "bg-amber-100"
            ]}
          >
            <b class="w-5 shrink-0 text-center font-black tabular-nums">{player.placement}</b>
            <div class="flex min-w-0 flex-1 items-center gap-2.5">
              <.player_identity
                player={player}
                photo_class="photo-small"
                crown={player.placement == 1}
              />
            </div>
            <span class="shrink-0 font-black tabular-nums">
              {format_score(player.score)} <span class="font-semibold">dmg</span>
            </span>
          </li>
        </ol>
      </div>
      <.result_foot back={@back} />
    </section>
    """
  end
end
