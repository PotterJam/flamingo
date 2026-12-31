defmodule FlamingoWeb.TelephoneComponents do
  use FlamingoWeb, :html

  @palette ~w(
    #FFFFFF #C1C1C1 #EF120B #FF7700 #FFE404 #08C202 #00FF91 #00B2FF #2220D3 #A302BA #DF69A7 #FFAC8A #A0522D
    #000000 #505050 #740A08 #C23900 #E8A202 #00461A #04785E #02569E #0E0865 #550069 #883454 #CC7C4D #63300D
  )
  @categories [
    {:derailment, "Biggest derailment", :shuffle},
    {:best_save, "Best save", :life_buoy},
    {:worst_drawing, "Wildest drawing", :paintbrush}
  ]

  attr :title, :string, required: true
  attr :players, :map, required: true
  attr :player_order, :list, required: true
  attr :submitted_ids, :any, required: true
  attr :current_step, :integer, default: nil
  attr :step_count, :integer, required: true
  attr :turn_start_time, :any, default: nil
  attr :turn_end_time, :any, default: nil
  slot :inner_block, required: true

  def play_board(assigns) do
    ~H"""
    <div class="scribble-game">
      <div class="game-board telephone-board">
        <aside class="game-players">
          <h2>Players</h2>
          <div class="game-players-scroll">
            <ul id="telephone-players">
              <li
                :for={id <- @player_order}
                id={"telephone-player-#{id}"}
                class={["game-row", id in @submitted_ids && "is-lit"]}
              >
                <.photo player={@players[id]} />
                <span class="min-w-0 flex-1 truncate">{@players[id].name}</span>
              </li>
            </ul>
          </div>
          <Layouts.sound_volume class="game-sound" slider_class="w-24" />
        </aside>
        <section class="game-stage">
          <.game_header
            word={@title}
            show_word
            turn_start_time={@turn_start_time}
            turn_end_time={@turn_end_time}
            show_timer={@turn_end_time != nil}
          >
            <:details>
              <span :if={@current_step} id="telephone-step-progress">
                Step {@current_step + 1} of {@step_count}
              </span>
            </:details>
          </.game_header>
          {render_slot(@inner_block)}
        </section>
      </div>
    </div>
    """
  end

  attr :choices, :list, required: true
  attr :submitted, :boolean, required: true
  attr :form, :map, required: true
  attr :viewer, :map, default: nil

  def prompt_phase(assigns) do
    ~H"""
    <div id="telephone-prompt-phase" class="game-phase">
      <%= if @submitted or @choices == [] do %>
        <.waiting id="prompt-submitted-waiting" viewer={@viewer} />
      <% else %>
        <div class="stage-space">
          <.word_cards
            id="telephone-prompt-choices"
            id_prefix="telephone-prompt-choice"
            event="select_prompt"
            choices={@choices}
          />
        </div>
        <div class="stage-bar">
          <.word_submission_form
            form={@form}
            field={@form[:prompt]}
            id="telephone-custom-prompt-form"
            input_id="telephone-custom-prompt-input"
            button_id="telephone-custom-prompt-submit"
            submit="select_prompt"
            placeholder="Or write your own…"
            button_label="Use this"
            maxlength={100}
            class="min-w-0 flex-1"
          />
        </div>
      <% end %>
    </div>
    """
  end

  attr :assignment, :map, default: nil

  def draw_phase(assigns) do
    assigns = assign(assigns, :palette, @palette)

    ~H"""
    <div id="telephone-draw-phase" class="game-phase">
      <.drawing_canvas
        :if={@assignment}
        id="drawing-canvas"
        is_drawer={true}
        show_toolbar={true}
        palette={@palette}
      />
      <.waiting :if={!@assignment} id="telephone-spectating" />
    </div>
    """
  end

  attr :assignment, :map, default: nil
  attr :submitted, :boolean, required: true
  attr :form, :map, required: true

  def guess_phase(assigns) do
    ~H"""
    <div id="telephone-guess-phase" class="game-phase">
      <.waiting :if={!@assignment} id="telephone-spectating" />
      <%= if @assignment do %>
        <.picture
          id={"telephone-guess-drawing-#{@assignment.source.id}"}
          ops={@assignment.source.value}
        />
        <div class="stage-bar">
          <p :if={@submitted} id="guess-submitted-waiting" class="guessed">
            Guess sent. Waiting for everyone else
          </p>
          <.word_submission_form
            :if={!@submitted}
            form={@form}
            field={@form[:text]}
            id="telephone-guess-form"
            input_id="telephone-guess-input"
            button_id="telephone-guess-submit"
            submit="submit_guess"
            placeholder="It looks like…"
            button_label="Send"
            maxlength={100}
            class="min-w-0 flex-1"
            mounted={JS.focus()}
          />
        </div>
      <% end %>
    </div>
    """
  end

  attr :id, :string, required: true
  attr :viewer, :map, default: nil

  defp waiting(assigns) do
    ~H"""
    <div id={@id} class="stage-space">
      <div class="word-wait">
        <div :if={@viewer} class="polaroid">
          <div class="snapshot">
            <.flamingo_avatar avatar={Map.get(@viewer, :avatar, %{})} label="" />
          </div>
          <p>Waiting for everyone else</p>
        </div>
        <p :if={!@viewer} class="telephone-note">You can watch the reveal when everyone finishes</p>
      </div>
    </div>
    """
  end

  attr :reveal, :map, required: true
  attr :players, :map, required: true
  attr :host?, :boolean, required: true
  attr :participation, :atom, required: true
  attr :votes, :map, required: true
  attr :selected_id, :string, default: nil

  def reveal_phase(assigns) do
    %{chain: chain, entry_index: index, entry_count: count} = assigns.reveal
    latest = List.last(chain.entries)
    entry = Enum.find(chain.entries, latest, &(&1.id == assigns.selected_id))

    assigns =
      assign(assigns,
        chain: chain,
        latest: latest,
        entry: entry,
        done?: index + 1 == count,
        last_chain?: assigns.reveal.chain_index + 1 == assigns.reveal.chain_count,
        votable: categories(entry),
        categories: @categories
      )

    ~H"""
    <div class="scribble-game">
      <div id="telephone-reveal-phase" class="chat-show">
        <section class="chat-board">
          <header>
            <.photo player={player(@players, @chain.origin_player_id)} />
            <h1>{player_name(@players, @chain.origin_player_id)}’s chain</h1>
            <span id="reveal-chain-progress">
              {@reveal.chain_index + 1} of {@reveal.chain_count}
            </span>
          </header>
          <div class="chat-window" aria-live="polite">
            <ol id="revealed-entries">
              <li
                :for={entry <- @chain.entries}
                id={"telephone-entry-#{entry.id}"}
                data-entry-type={entry.type}
              >
                <div>
                  <div class="chat-message">
                    <.photo player={sender(@players, @chain, entry)} />
                    <div>
                      <span class="chat-name">{sender(@players, @chain, entry).name}</span>
                      <span :if={entry.type != :drawing} class="chat-dots" aria-hidden="true">
                        <i></i><i></i><i></i>
                      </span>
                      <button
                        type="button"
                        class="chat-bubble"
                        aria-label={
                          entry.type == :drawing &&
                            "Drawing by #{sender(@players, @chain, entry).name}"
                        }
                        phx-click="select_link"
                        phx-value-entry-id={entry.id}
                        aria-pressed={to_string(entry.id == @entry.id)}
                        disabled={entry.type == :prompt or @participation != :active}
                      >
                        <.picture
                          :if={entry.type == :drawing}
                          id={"reveal-drawing-#{entry.id}"}
                          ops={entry.value}
                          replay
                        />
                        <span :if={entry.type != :drawing}>{present_text(entry.value)}</span>
                        <span class="chat-votes">
                          <span
                            :for={{category, label, icon} <- voted(@votes, entry)}
                            id={"voted-#{category}-#{entry.id}"}
                            class="vote-disc"
                            data-category={category}
                            title={label}
                          >
                            <.icon name={icon} class="size-5" />
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            </ol>
            <div :if={@done?} id={"chain-ending-#{@chain.id}"} class="chat-ending">
              <div>
                <p>
                  <strong>{present_text(hd(@chain.entries).value)}</strong>
                  became <strong>{ending(@chain)}</strong>
                </p>
              </div>
            </div>
          </div>
          <div class="chat-foot">
            <div id="reveal-votes">
              <p :if={@participation != :active}>Players are voting</p>
              <button
                :for={{category, label, icon} <- @categories}
                :if={@participation == :active}
                id={"vote-#{category}-#{@entry.id}"}
                type="button"
                phx-click="vote"
                phx-value-category={category}
                phx-value-entry-id={@entry.id}
                aria-pressed={to_string(@votes[category] == @entry.id)}
                disabled={!List.keymember?(@votable, category, 0)}
              >
                <span class="vote-disc" data-category={category}>
                  <.icon name={icon} class="size-6" />
                </span>
                {label}
              </button>
            </div>
            <div id="reveal-controls">
              <.button
                :if={@host?}
                id="advance-telephone-reveal"
                phx-click="advance_reveal"
                phx-hook="RevealLock"
                data-entry={@latest.id}
                data-lock-ms={lock_ms(@latest, @done?)}
              >
                {cond do
                  not @done? -> "Next"
                  @last_chain? -> "Show awards"
                  true -> "Next chain"
                end}
                <.icon name={:arrow_right} class="size-5" />
              </.button>
              <p :if={!@host?} id="waiting-for-reveal-host">
                Waiting for the host
              </p>
            </div>
          </div>
        </section>
      </div>
      <Layouts.sound_volume class="game-sound" slider_class="w-24" />
    </div>
    """
  end

  attr :awards, :map, required: true
  attr :players, :map, required: true
  attr :host?, :boolean, required: true

  def awards_phase(assigns) do
    assigns =
      assign(assigns,
        won:
          for {category, label, icon} <- @categories, award = assigns.awards[category] do
            {category, label, icon, award}
          end
      )

    ~H"""
    <div class="scribble-game">
      <div id="telephone-awards" class="chat-show">
        <section class="chat-board">
          <div class="awards">
            <p :if={@won == []} id="telephone-no-awards">Nobody voted this time</p>
            <article
              :for={{category, label, icon, award} <- @won}
              id={"telephone-award-#{category}"}
              class="award"
              data-category={category}
            >
              <h2>
                <span class="vote-disc"><.icon name={icon} class="size-6" /></span>
                {label}
              </h2>
              <.picture
                id={"award-drawing-#{category}"}
                ops={award.drawing.value}
                label={"Drawing by #{player_name(@players, award.drawing.player_id)}"}
              />
              <p :if={award.text || category == :worst_drawing || award.entry.type == :guess}>
                <span>{if category == :worst_drawing, do: "Meant to be", else: "Guessed as"}</span>
                <strong>{present_text(award.text)}</strong>
              </p>
              <footer>
                <.photo player={player(@players, award.player_id)} />
                <span>
                  <span>{if award.entry.type == :guess, do: "Guessed by", else: "Drawn by"}</span>
                  <strong>{player_name(@players, award.player_id)}</strong>
                </span>
                <span>{award.votes} {if award.votes == 1, do: "vote", else: "votes"}</span>
              </footer>
            </article>
          </div>
          <div class="chat-foot is-slim">
            <.button
              :if={@host?}
              id="return-to-lobby"
              phx-click="return_to_lobby"
              variant="ghost"
              class="gap-2"
            >
              <.icon name={:arrow_left} class="size-5" /> Back to lobby
            </.button>
            <p :if={!@host?}>Waiting for the host</p>
          </div>
        </section>
      </div>
      <Layouts.sound_volume class="game-sound" slider_class="w-24" />
    </div>
    """
  end

  attr :id, :string, required: true
  attr :ops, :list, default: []
  attr :replay, :boolean, default: false
  attr :label, :string, default: nil

  defp picture(assigns) do
    ~H"""
    <span
      id={@id}
      class="telephone-picture"
      role={@label && "img"}
      aria-label={@label}
      phx-hook="DrawingCanvas"
      phx-update="ignore"
      data-is-drawer="false"
      data-final-drawing-replay={to_string(@replay)}
      data-final-drawing-replay-ms="3500"
      data-final-drawing-events={Jason.encode!(@ops || [])}
    >
      <canvas width="700" height="500"></canvas>
    </span>
    """
  end

  def present_text(nil), do: "Nothing"
  def present_text(value), do: value

  defp ending(chain) do
    chain.entries
    |> Enum.reject(&(&1.type == :drawing))
    |> List.last()
    |> then(&present_text(&1.value))
  end

  defp lock_ms(%{type: :drawing}, false), do: 400
  defp lock_ms(%{type: :drawing}, true), do: 900
  defp lock_ms(_latest, false), do: 1_500
  defp lock_ms(_latest, true), do: 2_800

  defp voted(votes, entry),
    do: Enum.filter(@categories, fn {category, _, _} -> votes[category] == entry.id end)

  defp categories(%{type: :drawing}), do: @categories
  defp categories(%{type: :prompt}), do: []
  defp categories(_guess), do: Enum.reject(@categories, &(elem(&1, 0) == :worst_drawing))

  defp sender(players, chain, entry),
    do: player(players, entry.player_id || chain.origin_player_id)

  defp player(players, id), do: Map.get(players, id, %{name: "Unknown player"})
  defp player_name(players, id), do: player(players, id).name
end
