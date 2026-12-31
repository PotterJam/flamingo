defmodule FlamingoWeb.TelephoneLiveTest do
  use FlamingoWeb.ConnCase, async: true

  import Phoenix.LiveViewTest

  alias Flamingo.{RoomSupervisor, Rooms}

  defp join_connected(room_id, name) do
    parent = self()

    pid =
      start_supervised!(
        Supervisor.child_spec(
          {Task, fn -> connected_player(parent, room_id, name) end},
          id: {:telephone_player, make_ref()}
        )
      )

    assert_receive {:connected, ^pid, token, snapshot}
    Process.put({:telephone_player, token}, pid)
    {token, snapshot}
  end

  defp connected_player(parent, room_id, name) do
    {:ok, token, _snapshot} = Rooms.join(room_id, name)
    {:ok, snapshot} = Rooms.connect(room_id, token)
    send(parent, {:connected, self(), token, snapshot})
    player_loop()
  end

  defp player_loop do
    receive do
      {:call, caller, ref, operation} ->
        send(caller, {ref, operation.()})
        player_loop()

      _room_message ->
        player_loop()
    end
  end

  defp as_player(token, operation) do
    pid = Process.get({:telephone_player, token})
    assert is_pid(pid)
    ref = make_ref()
    send(pid, {:call, self(), ref, operation})
    assert_receive {^ref, result}
    result
  end

  defp command_as(room_id, token, command),
    do: as_player(token, fn -> Rooms.command(room_id, command) end)

  defp draw_event_as(room_id, token, event),
    do: as_player(token, fn -> Rooms.draw_event(room_id, event) end)

  defp snapshot_as(room_id, token),
    do: as_player(token, fn -> Rooms.snapshot(room_id) end)

  defp room_pid(room_id), do: :global.whereis_name({:flamingo_room, room_id})

  defp expire_phase(room_id) do
    pid = room_pid(room_id)
    %{phase_timer: timer} = :sys.get_state(pid)
    send(pid, {:game_timeout, :phase, timer.key, timer.generation})
    _ = :sys.get_state(pid)
  end

  defp start_telephone(room_id, host_token, other_token) do
    :ok =
      as_player(host_token, fn ->
        Flamingo.TestGames.start_game(room_id, %{
          game_mode: :telephone,
          turn_length: 30,
          custom_words: ["orbital llama", "velvet cactus"],
          include_default_words: false
        })
      end)

    _ = :sys.get_state(room_pid(room_id))

    {:ok, host_snapshot} = snapshot_as(room_id, host_token)
    {:ok, other_snapshot} = snapshot_as(room_id, other_token)

    :ok =
      command_as(
        room_id,
        host_token,
        {:select_prompt, List.first(host_snapshot.prompt_choices)}
      )

    :ok =
      command_as(
        room_id,
        other_token,
        {:select_prompt, List.first(other_snapshot.prompt_choices)}
      )

    _ = :sys.get_state(room_pid(room_id))
  end

  setup do
    room_id = "telephone-live-#{System.unique_integer([:positive])}"
    {:ok, ^room_id} = RoomSupervisor.start_room(room_id)
    %{room_id: room_id}
  end

  test "host selects Telephone in the lobby and follows the redirect into a private draw", %{
    conn: conn,
    room_id: room_id
  } do
    {host_token, _} = join_connected(room_id, "Alice")
    {other_token, _} = join_connected(room_id, "Bob")
    {:ok, lobby, _html} = live(conn, ~p"/game/#{room_id}?resume_token=#{host_token}")

    lobby |> element("#game-mode-telephone") |> render_click()

    lobby
    |> element("#settings-form")
    |> render_change(%{
      "settings" => %{
        "turn_length" => "30",
        "word_list" => "custom",
        "custom_words" => "orbital llama\nvelvet cactus"
      }
    })

    lobby
    |> form("#settings-form", %{
      "settings" => %{
        "turn_length" => "30",
        "word_list" => "custom",
        "custom_words" => "orbital llama\nvelvet cactus"
      }
    })
    |> render_submit()

    path = "/game/#{room_id}/telephone?resume_token=#{host_token}"
    assert_redirect(lobby, path)
    {:ok, telephone, _html} = live(conn, path)

    assert has_element?(telephone, "#telephone-prompt-phase")
    assert has_element?(telephone, "#telephone-prompt-choices button")
    assert has_element?(telephone, "#telephone-custom-prompt-form")

    assert_push_event(telephone, "sync_round_audio", %{music: false, countdown_end: nil})

    telephone
    |> form("#telephone-custom-prompt-form", %{"prompt" => "moon trampoline"})
    |> render_submit()

    assert has_element?(telephone, "#prompt-submitted-waiting")

    {:ok, other_snapshot} = snapshot_as(room_id, other_token)

    :ok =
      command_as(
        room_id,
        other_token,
        {:select_prompt, List.first(other_snapshot.prompt_choices)}
      )

    _ = :sys.get_state(room_pid(room_id))

    assert has_element?(telephone, "#telephone-draw-phase")

    assert_push_event(telephone, "sync_round_audio", %{music: true, countdown_end: draw_end_time})

    assert is_binary(draw_end_time)

    assert has_element?(telephone, "#game-word-answer", "moon trampoline")

    assert has_element?(telephone, "#drawing-canvas canvas")
    refute has_element?(telephone, "#submit-telephone-drawing")
  end

  test "the reveal opens after the last guess and adds one message at a time",
       %{
         conn: conn,
         room_id: room_id
       } do
    {host_token, %{viewer_id: host_id}} = join_connected(room_id, "Alice")
    {bob_token, %{viewer_id: bob_id}} = join_connected(room_id, "Bob")
    start_telephone(room_id, host_token, bob_token)

    {:ok, host, _html} =
      live(conn, ~p"/game/#{room_id}/telephone?resume_token=#{host_token}")

    {:ok, bob_snapshot} = snapshot_as(room_id, bob_token)
    assert bob_snapshot.viewer_id == bob_id
    assert bob_snapshot.assignment.chain_id != nil
    refute has_element?(host, "#game-word-answer", bob_snapshot.assignment.source.value)
    assert host_id != bob_id

    start_event = %{
      "event_type" => "start",
      "x" => 40,
      "y" => 50,
      "color" => "#EF120B",
      "line_width" => 9
    }

    end_event = %{
      "event_type" => "end",
      "start_x" => 40,
      "start_y" => 50,
      "end_x" => 180,
      "end_y" => 160,
      "color" => "#EF120B",
      "line_width" => 9
    }

    host |> element("#drawing-canvas") |> render_hook("draw_event", start_event)
    host |> element("#drawing-canvas") |> render_hook("draw_event", end_event)
    :ok = draw_event_as(room_id, bob_token, start_event)
    :ok = draw_event_as(room_id, bob_token, end_event)
    _ = :sys.get_state(room_pid(room_id))

    expire_phase(room_id)

    assert has_element?(host, "#telephone-guess-phase")
    {:ok, %{assignment: %{source: source}}} = snapshot_as(room_id, host_token)

    assert has_element?(
             host,
             "#telephone-guess-drawing-#{source.id}:not([data-final-drawing-events='[]'])"
           )

    assert has_element?(host, "#telephone-guess-form")

    host
    |> form("#telephone-guess-form", %{"guess" => %{"text" => "a moon llama"}})
    |> render_submit()

    assert has_element?(host, "#guess-submitted-waiting")
    :ok = command_as(room_id, bob_token, {:submit_guess, "a cactus moon"})
    _ = :sys.get_state(room_pid(room_id))

    assert has_element?(host, "#telephone-reveal-phase")
    assert has_element?(host, "#revealed-entries li[data-entry-type='prompt']")
    assert has_element?(host, "#reveal-votes button[disabled]")
    refute has_element?(host, "#reveal-votes button:not([disabled])")
    refute has_element?(host, "#revealed-entries li:nth-child(2)")

    {:ok, bob_view, _html} =
      live(build_conn(), ~p"/game/#{room_id}/telephone?resume_token=#{bob_token}")

    refute has_element?(bob_view, "#advance-telephone-reveal")
    assert has_element?(bob_view, "#waiting-for-reveal-host")

    host |> element("#advance-telephone-reveal", "Next") |> render_click()
    assert has_element?(bob_view, "#revealed-entries li:nth-child(2)[data-entry-type='drawing']")
    host |> element("#reveal-votes button", "Wildest drawing") |> render_click()
    assert has_element?(host, "#revealed-entries li:nth-child(2) [title='Wildest drawing']")
    refute has_element?(bob_view, "#revealed-entries [title='Wildest drawing']")

    host |> element("#advance-telephone-reveal", "Next") |> render_click()

    assert has_element?(host, "#revealed-entries li:nth-child(1)[data-entry-type='prompt']")
    assert has_element?(host, "#revealed-entries li:nth-child(3)[data-entry-type='guess']")
    assert has_element?(host, "#reveal-votes button[disabled]", "Wildest drawing")

    host |> element("#revealed-entries li:nth-child(2) button") |> render_click()
    refute has_element?(host, "#reveal-votes button[disabled]")

    host |> element("#advance-telephone-reveal", "Next chain") |> render_click()
    refute has_element?(host, "#revealed-entries li:nth-child(2)")

    host |> element("#advance-telephone-reveal") |> render_click()
    host |> element("#advance-telephone-reveal") |> render_click()
    assert has_element?(host, "#advance-telephone-reveal", "Show awards")
  end

  test "drawing deltas stay private and reconnect receives the current baseline", %{
    conn: conn,
    room_id: room_id
  } do
    {host_token, _} = join_connected(room_id, "Alice")
    {bob_token, _} = join_connected(room_id, "Bob")
    start_telephone(room_id, host_token, bob_token)
    {:ok, host, _html} = live(conn, ~p"/game/#{room_id}/telephone?resume_token=#{host_token}")
    assert_push_event(host, "drawing_state", %{events: []})

    event = %{
      "event_type" => "start",
      "x" => 12,
      "y" => 34,
      "color" => "#000000",
      "line_width" => 4
    }

    host |> element("#drawing-canvas") |> render_hook("draw_event", event)
    _ = :sys.get_state(room_pid(room_id))

    {:ok, duplicate, _html} =
      live(build_conn(), ~p"/game/#{room_id}/telephone?resume_token=#{host_token}")

    assert_push_event(duplicate, "drawing_state", %{events: [^event]})
  end

  test "revealed entries can be voted on and the host completes reveal to awards", %{
    conn: conn,
    room_id: room_id
  } do
    {host_token, _} = join_connected(room_id, "Alice")
    {bob_token, _} = join_connected(room_id, "Bob")
    start_telephone(room_id, host_token, bob_token)
    {:ok, host, _html} = live(conn, ~p"/game/#{room_id}/telephone?resume_token=#{host_token}")

    expire_phase(room_id)
    host |> form("#telephone-guess-form", %{"guess" => %{"text" => "moon"}}) |> render_submit()
    :ok = command_as(room_id, bob_token, {:submit_guess, "cactus"})
    for _ <- 1..2, do: host |> element("#advance-telephone-reveal") |> render_click()

    {:ok, snapshot} = snapshot_as(room_id, host_token)
    drawing = Enum.find(snapshot.reveal.chain.entries, &(&1.type == :drawing))
    vote_id = "vote-worst_drawing-#{drawing.id}"
    host |> element("#telephone-entry-#{drawing.id} button") |> render_click()
    assert has_element?(host, "##{vote_id}")
    host |> element("##{vote_id}") |> render_click()
    assert has_element?(host, "##{vote_id}[aria-pressed='true']")
    :ok = command_as(room_id, bob_token, {:vote, :worst_drawing, drawing.id})

    assert host
           |> element("##{vote_id}")
           |> render()
           |> LazyHTML.from_fragment()
           |> LazyHTML.text()
           |> String.trim() ==
             "Wildest drawing"

    for _ <- 1..4 do
      host |> element("#advance-telephone-reveal") |> render_click()
    end

    [prompt | _] = snapshot.reveal.chain.entries

    award = "#telephone-award-worst_drawing"
    artist = snapshot.players[drawing.player_id].name
    assert has_element?(host, "#{award} p", "Meant to be")
    assert has_element?(host, "#{award} p", prompt.value)
    assert has_element?(host, "#{award} footer", "Drawn by")
    assert has_element?(host, "#{award} footer", artist)
    assert has_element?(host, "#{award} footer", "2 votes")
    refute has_element?(host, "#telephone-award-derailment")
  end

  test "Telephone URL redirects Scribble rooms safely and rejects a bad token", %{
    conn: conn,
    room_id: room_id
  } do
    {host_token, _} = join_connected(room_id, "Alice")
    {_bob_token, _} = join_connected(room_id, "Bob")

    assert {:error, {:live_redirect, %{to: scribble_path}}} =
             live(conn, ~p"/game/#{room_id}/telephone?resume_token=#{host_token}")

    assert scribble_path == "/game/#{room_id}?resume_token=#{host_token}"

    assert {:error, {:live_redirect, %{to: "/"}}} =
             live(build_conn(), ~p"/game/#{room_id}/telephone?resume_token=not-a-token")
  end
end
