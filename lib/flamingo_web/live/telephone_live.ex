defmodule FlamingoWeb.TelephoneLive do
  use FlamingoWeb, :live_view

  alias Flamingo.{GameSettings, Rooms}
  alias FlamingoWeb.RoomRoute
  alias FlamingoWeb.TelephoneComponents

  def mount(%{"room_id" => room_id}, _session, socket) do
    defaults = GameSettings.defaults()

    {:ok,
     assign(socket,
       room_id: room_id,
       resume_token: nil,
       viewer_id: nil,
       participation: :spectator,
       phase: :telephone_draw,
       players: %{},
       player_order: [],
       host_id: nil,
       turn_length: defaults.turn_length,
       current_step: nil,
       step_count: 0,
       submitted_ids: MapSet.new(),
       prompt_choices: [],
       assignment: nil,
       reveal: nil,
       votes: %{},
       awards: %{},
       selected_id: nil,
       word_list: defaults.word_list,
       custom_words: defaults.custom_words,
       include_default_words: defaults.include_default_words,
       turn_start_time: nil,
       turn_end_time: nil,
       drawing_key: nil,
       prompt_form: to_form(%{"prompt" => ""}),
       guess_form: to_form(%{"text" => ""}, as: :guess)
     )}
  end

  def handle_params(%{"resume_token" => token}, _uri, socket) do
    if connected?(socket) do
      case Rooms.connect(socket.assigns.room_id, token) do
        {:ok, snapshot} ->
          {:noreply,
           socket |> assign(:resume_token, token) |> RoomRoute.route(snapshot, &apply_snapshot/2)}

        {:error, _reason} ->
          {:noreply, push_navigate(socket, to: ~p"/")}
      end
    else
      {:noreply, assign(socket, :resume_token, token)}
    end
  end

  def handle_params(_params, _uri, socket),
    do: {:noreply, push_navigate(socket, to: ~p"/")}

  def render(assigns) do
    ~H"""
    <Layouts.app flash={@flash} background="" show_logo={false} show_sound_controls={false}>
      <.flamingo_background mode={FlamingoWeb.GameModes.Telephone} />
      <main id="telephone-game">
        <%= case @phase do %>
          <% :telephone_reveal -> %>
            <TelephoneComponents.reveal_phase
              reveal={@reveal}
              players={@players}
              host?={@viewer_id == @host_id}
              participation={@participation}
              votes={@votes}
              selected_id={@selected_id}
            />
          <% :game_ended -> %>
            <TelephoneComponents.awards_phase
              awards={@awards}
              players={@players}
              host?={@viewer_id == @host_id}
            />
          <% phase -> %>
            <TelephoneComponents.play_board
              :if={@viewer_id}
              title={title(assigns)}
              players={@players}
              player_order={@player_order}
              submitted_ids={@submitted_ids}
              current_step={@current_step}
              step_count={@step_count}
              turn_start_time={@turn_start_time}
              turn_end_time={@turn_end_time}
            >
              <TelephoneComponents.prompt_phase
                :if={phase == :telephone_prompt}
                choices={@prompt_choices}
                submitted={submitted?(assigns)}
                form={@prompt_form}
                viewer={@players[@viewer_id]}
              />
              <TelephoneComponents.draw_phase
                :if={phase == :telephone_draw}
                assignment={@assignment}
              />
              <TelephoneComponents.guess_phase
                :if={phase == :telephone_guess}
                assignment={@assignment}
                submitted={submitted?(assigns)}
                form={@guess_form}
              />
            </TelephoneComponents.play_board>
        <% end %>
      </main>
    </Layouts.app>
    """
  end

  def handle_event("draw_event", event, socket) do
    Rooms.draw_event(socket.assigns.room_id, event)
    {:noreply, socket}
  end

  def handle_event("select_prompt", %{"choice" => prompt}, socket),
    do: command(socket, {:select_prompt, prompt})

  def handle_event("select_prompt", %{"prompt" => prompt}, socket),
    do: command(socket, {:select_prompt, prompt})

  def handle_event("submit_guess", %{"guess" => %{"text" => text}}, socket) do
    command(socket, {:submit_guess, text}, reset_form?: true)
  end

  def handle_event("select_link", %{"entry-id" => entry_id}, socket),
    do: {:noreply, assign(socket, :selected_id, entry_id)}

  def handle_event("advance_reveal", _params, socket), do: command(socket, :advance_reveal)

  def handle_event("vote", %{"category" => category, "entry-id" => entry_id}, socket) do
    category =
      Enum.find([:derailment, :best_save, :worst_drawing], &(Atom.to_string(&1) == category))

    if category, do: command(socket, {:vote, category, entry_id}), else: {:noreply, socket}
  end

  def handle_event("return_to_lobby", _params, socket) do
    result(socket, Rooms.return_to_lobby(socket.assigns.room_id))
  end

  def handle_info({:room_snapshot, snapshot}, socket),
    do: {:noreply, RoomRoute.route(socket, snapshot, &apply_snapshot/2)}

  def handle_info({:draw_event, %{actor_id: actor_id, event: event}}, socket) do
    if actor_id == socket.assigns.viewer_id,
      do: {:noreply, push_event(socket, "draw_event", event)},
      else: {:noreply, socket}
  end

  def handle_info(_message, socket), do: {:noreply, socket}

  defp command(socket, command, opts \\ []) do
    case Rooms.command(socket.assigns.room_id, command) do
      :ok ->
        socket =
          if opts[:reset_form?],
            do: assign(socket, :guess_form, to_form(%{"text" => ""}, as: :guess)),
            else: socket

        {:noreply, socket}

      {:error, reason} ->
        {:noreply, put_flash(socket, :error, command_error(reason))}

      other ->
        result(socket, other)
    end
  end

  defp result(socket, :ok), do: {:noreply, socket}

  defp result(socket, {:error, reason}),
    do: {:noreply, put_flash(socket, :error, command_error(reason))}

  defp result(socket, _), do: {:noreply, socket}

  defp apply_snapshot(socket, snapshot) do
    initial? = is_nil(socket.assigns.viewer_id)
    old_phase = socket.assigns.phase

    selected_id =
      if old_phase == snapshot.phase and
           reveal_position(socket.assigns.reveal) == reveal_position(snapshot.reveal),
         do: socket.assigns.selected_id

    assignment = Map.get(snapshot, :assignment)
    key = assignment && {Map.get(snapshot, :current_step), assignment.chain_id}
    baseline? = key != socket.assigns.drawing_key and Map.get(snapshot, :phase) == :telephone_draw

    socket =
      assign(socket,
        viewer_id: snapshot.viewer_id,
        participation: snapshot.participation,
        phase: snapshot.phase,
        players: snapshot.players,
        player_order: snapshot.player_order,
        host_id: snapshot.host_id,
        turn_length: snapshot.turn_length,
        current_step: snapshot.current_step,
        step_count: snapshot.step_count,
        submitted_ids: snapshot.submitted_ids,
        prompt_choices: Map.get(snapshot, :prompt_choices, []),
        assignment: assignment,
        reveal: snapshot.reveal,
        votes: snapshot.votes,
        awards: snapshot.awards,
        selected_id: selected_id,
        word_list: snapshot.word_list,
        custom_words: snapshot.custom_words,
        include_default_words: snapshot.include_default_words,
        turn_start_time: Map.get(snapshot, :turn_start_time),
        turn_end_time: Map.get(snapshot, :turn_end_time),
        drawing_key: key
      )

    socket =
      if baseline?,
        do:
          push_event(socket, "drawing_state", %{events: Map.get(assignment, :current_drawing, [])}),
        else: socket

    socket =
      push_event(socket, "set_timer", %{
        end_time: iso_time(Map.get(snapshot, :turn_end_time))
      })

    if initial? or old_phase != snapshot.phase, do: sync_round_audio(socket), else: socket
  end

  defp title(%{phase: :telephone_prompt} = assigns),
    do:
      if(submitted?(assigns) or assigns.prompt_choices == [],
        do: "Get ready",
        else: "Choose what to draw"
      )

  defp title(%{phase: :telephone_draw, assignment: %{source: source}}),
    do: TelephoneComponents.present_text(source.value)

  defp title(%{phase: :telephone_draw}), do: "Everyone is drawing"
  defp title(%{phase: :telephone_guess, assignment: nil}), do: "Everyone is guessing"
  defp title(%{phase: :telephone_guess}), do: "What is this?"

  defp submitted?(assigns), do: MapSet.member?(assigns.submitted_ids, assigns.viewer_id)

  # Music plays while players draw or guess; the countdown only closes drawing.
  defp sync_round_audio(socket) do
    %{phase: phase, turn_end_time: end_time} = socket.assigns

    push_event(socket, "sync_round_audio", %{
      music: phase in [:telephone_draw, :telephone_guess],
      countdown_end: if(phase == :telephone_draw, do: iso_time(end_time))
    })
  end

  defp reveal_position(%{chain_index: chain_index, entry_index: entry_index}),
    do: {chain_index, entry_index}

  defp reveal_position(_reveal), do: nil
  defp iso_time(%DateTime{} = value), do: DateTime.to_iso8601(value)
  defp iso_time(value) when is_binary(value), do: value
  defp iso_time(_), do: nil
  defp command_error(:invalid_prompt), do: "Choose a prompt or write one of your own."
  defp command_error(:prompt_taken), do: "That prompt is already in this game. Try another one."
  defp command_error(:invalid_guess), do: "Add a guess between 1 and 100 characters."
  defp command_error(:already_submitted), do: "You already sent this link."
  defp command_error(:not_host), do: "Only the host can do that."
  defp command_error(reason), do: "That didn't work (#{reason}). Please try again."
end
