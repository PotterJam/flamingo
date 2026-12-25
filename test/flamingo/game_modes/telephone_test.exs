defmodule Flamingo.GameModes.TelephoneTest do
  use ExUnit.Case, async: true

  import Flamingo.TestAssertions, only: [assert_fields: 2]

  alias Flamingo.GameModes.Telephone

  defp roster(order) do
    names = %{"a" => "Alice", "b" => "Bob", "c" => "Cara", "s" => "Sam"}

    %{
      players:
        Map.new(
          order,
          &{&1, %{id: &1, name: Map.get(names, &1, String.upcase(&1)), connected: true}}
        ),
      player_order: order,
      host_id: "a"
    }
  end

  defp context(roster, actor \\ "a", options \\ []) do
    %{
      roster: roster,
      actor_id: actor,
      now: ~U[2026-01-01 00:00:00Z],
      word_choices: fn count, _used, _options ->
        Enum.take(["cat", "dog", "bird", "fish", "horse", "frog"], count)
      end,
      select_candidate: Keyword.get(options, :select_candidate, &List.first/1)
    }
  end

  defp started(order \\ ["a", "b", "c"], opts \\ []) do
    game_roster = roster(order)

    state =
      Enum.reduce(order, Telephone.new(), fn id, state ->
        {:ok, %{state: state}} =
          Telephone.admit_member(state, game_roster.players[id], context(game_roster))

        state
      end)

    {:ok, %{state: state}} =
      Telephone.start(state, %{turn_length: 15}, context(game_roster, "a", opts))

    state =
      if Keyword.get(opts, :choose_prompts, true) do
        Enum.reduce(order, state, fn id, state ->
          prompt = state.prompt_choices |> Map.fetch!(id) |> List.first()

          {:ok, %{state: state}} =
            Telephone.command(state, id, {:select_prompt, prompt}, context(game_roster, id))

          state
        end)
      else
        state
      end

    {state, game_roster}
  end

  defp complete_step(%{phase: :telephone_draw} = state, game_roster) do
    {:ok, %{state: state}} = Telephone.timeout(state, :telephone_step, context(game_roster))
    state
  end

  defp complete_step(%{phase: :telephone_guess} = state, game_roster) do
    Enum.reduce(game_roster.player_order, state, fn id, state ->
      {:ok, %{state: state}} =
        Telephone.command(state, id, {:submit_guess, "guess #{id}"}, context(game_roster))

      state
    end)
  end

  test "players privately choose the prompts that start their chains" do
    {state, game_roster} = started(["a", "b"], choose_prompts: false)

    assert state.phase == :telephone_prompt
    assert Telephone.view(state, "a", game_roster).prompt_choices == ["cat", "bird", "horse"]
    assert Telephone.view(state, "b", game_roster).prompt_choices == ["dog", "fish", "frog"]

    {:ok, %{state: state}} =
      Telephone.command(state, "a", {:select_prompt, "bird"}, context(game_roster, "a"))

    assert state.phase == :telephone_prompt
    assert MapSet.member?(state.submitted, "a")

    assert {:error, :invalid_prompt} =
             Telephone.command(
               state,
               "b",
               {:select_prompt, ""},
               context(game_roster, "b")
             )

    {:ok, %{state: state}} =
      Telephone.command(state, "b", {:select_prompt, "my own prompt"}, context(game_roster, "b"))

    assert state.phase == :telephone_draw
    assert Enum.map(state.chains, &hd(&1.entries).value) == ["bird", "my own prompt"]
  end

  test "prompt choices and selected custom prompts are unique across players" do
    {state, game_roster} = started(["a", "b", "c"], choose_prompts: false)

    choices = state.prompt_choices |> Map.values() |> List.flatten()
    assert length(choices) == length(Enum.uniq_by(choices, &String.downcase/1))

    {:ok, %{state: state}} =
      Telephone.command(state, "a", {:select_prompt, "Moon Base"}, context(game_roster, "a"))

    assert {:error, :prompt_taken} =
             Telephone.command(
               state,
               "b",
               {:select_prompt, " moon base "},
               context(game_roster, "b")
             )

    other_player_choice = state.prompt_choices |> Map.fetch!("c") |> List.first()

    assert {:error, :prompt_taken} =
             Telephone.command(
               state,
               "b",
               {:select_prompt, String.upcase(other_player_choice)},
               context(game_roster, "b")
             )
  end

  test "rotates chains, alternates phases, and keeps drawings viewer-private" do
    {state, game_roster} = started()
    assert Telephone.view(state, "a", game_roster).assignment.chain_id == "telephone-chain-0"

    event = %{
      "event_type" => "start",
      "x" => 1,
      "y" => 2,
      "color" => "#000000",
      "line_width" => 4
    }

    {:ok, %{state: state, drawing_delta: delta, drawing_scope: :actor}} =
      Telephone.command(state, "a", {:draw, event}, context(game_roster))

    assert delta == %{actor_id: "a", event: event}
    assert Telephone.view(state, "a", game_roster).assignment.current_drawing == [event]
    assert Telephone.view(state, "b", game_roster).assignment.current_drawing == []

    state = complete_step(state, game_roster)
    assert state.phase == :telephone_guess
    assert Telephone.view(state, "a", game_roster).assignment.chain_id == "telephone-chain-2"
    assert Telephone.view(state, "a", game_roster).assignment.source.type == :drawing

    state = complete_step(state, game_roster)
    assert state.phase == :telephone_draw
    assert Telephone.view(state, "a", game_roster).assignment.chain_id == "telephone-chain-1"
    assert Telephone.view(state, "a", game_roster).assignment.source.value == "guess c"
  end

  test "uses one shuffled circle, returns each chain privately, and waits for the host" do
    pick_middle = &Enum.at(&1, div(length(&1), 2))
    order = ["a", "b", "c", "d", "e"]
    {state, game_roster} = started(order, select_candidate: pick_middle)

    assert state.pass_order == ["c", "d", "b", "e", "a"]

    {assignments, returned} =
      Enum.map_reduce(1..length(order), state, fn _step, state ->
        round_assignments =
          Map.new(order, fn player_id ->
            assignment = Telephone.view(state, player_id, game_roster).assignment
            {player_id, assignment.chain_id}
          end)

        {round_assignments, complete_step(state, game_roster)}
      end)

    chain_ids = MapSet.new(Enum.map(returned.chains, & &1.id))

    assert Enum.all?(assignments, fn round ->
             round |> Map.values() |> MapSet.new() == chain_ids
           end)

    assert Enum.all?(order, fn player_id ->
             assignments
             |> Enum.map(&Map.fetch!(&1, player_id))
             |> MapSet.new() == chain_ids
           end)

    assert Enum.all?(returned.chains, fn chain ->
             origin_index = Enum.find_index(returned.pass_order, &(&1 == chain.origin_player_id))

             expected_circle =
               Enum.drop(returned.pass_order, origin_index) ++
                 Enum.take(returned.pass_order, origin_index)

             Enum.map(tl(chain.entries), & &1.player_id) == expected_circle
           end)

    assert returned.phase == :telephone_return

    assert Enum.all?(order, fn player_id ->
             view = Telephone.view(returned, player_id, game_roster)
             chain = Enum.find(returned.chains, &(&1.origin_player_id == player_id))

             view.reveal == nil and view.assignment.type == :return and
               view.assignment.chain_id == chain.id and
               view.assignment.origin == List.first(chain.entries) and
               view.assignment.source == List.last(chain.entries) and
               not Map.has_key?(view.assignment, :entries)
           end)

    assert {:error, :not_host} =
             Telephone.command(returned, "b", :start_reveal, context(game_roster, "b"))

    {:ok, %{state: reveal}} =
      Telephone.command(returned, "a", :start_reveal, context(game_roster))

    assert reveal.phase == :telephone_reveal
    assert length(Telephone.view(reveal, "b", game_roster).reveal.chain.entries) == 1
  end

  test "drawing waits for its timeout even when a player disconnects" do
    {state, game_roster} = started(["a", "b"])
    offline_roster = put_in(game_roster.players["b"].connected, false)

    {:ok, %{state: state}} =
      Telephone.connection_changed(state, "b", :offline, context(offline_roster))

    assert state.phase == :telephone_draw

    {:ok, %{state: state}} = Telephone.timeout(state, :telephone_step, context(offline_roster))
    assert state.phase == :telephone_guess
    assert Enum.at(state.chains, 1).entries |> List.last() |> Map.fetch!(:value) == nil

    {:ok, %{state: returned}} = Telephone.timeout(state, :telephone_step, context(offline_roster))
    assert returned.phase == :telephone_return
    assert Enum.all?(returned.chains, &(length(&1.entries) == 3))
  end

  test "timeout preserves drawings that reached the server before a disconnect" do
    {state, game_roster} = started(["a", "b"])

    event = %{
      "event_type" => "start",
      "x" => 10,
      "y" => 20,
      "color" => "#000000",
      "line_width" => 9
    }

    {:ok, %{state: state}} =
      Telephone.command(state, "b", {:draw, event}, context(game_roster, "b"))

    offline_roster = put_in(game_roster.players["b"].connected, false)

    {:ok, %{state: disconnected}} =
      Telephone.connection_changed(state, "b", :offline, context(offline_roster))

    assert disconnected.phase == :telephone_draw

    {:ok, %{state: disconnected}} =
      Telephone.timeout(disconnected, :telephone_step, context(offline_roster))

    assert Telephone.view(disconnected, "a", offline_roster).assignment.source.value == [
             ["p", "#000000", 9, [10, 20]]
           ]

    {state, game_roster} = started(["a", "b"])

    {:ok, %{state: state}} =
      Telephone.command(state, "b", {:draw, event}, context(game_roster, "b"))

    {:ok, %{state: timed_out}} =
      Telephone.timeout(state, :telephone_step, context(game_roster))

    assert timed_out.phase == :telephone_guess

    assert Telephone.view(timed_out, "a", game_roster).assignment.source.value == [
             ["p", "#000000", 9, [10, 20]]
           ]

    assert Enum.at(timed_out.chains, 0).entries |> List.last() |> Map.fetch!(:value) == nil
  end

  test "a transient fully-offline room does not skip a step" do
    {state, game_roster} = started(["a", "b"])

    offline_roster =
      update_in(game_roster.players, fn players ->
        Map.new(players, fn {id, player} -> {id, %{player | connected: false}} end)
      end)

    {:ok, %{state: unchanged}} =
      Telephone.connection_changed(state, "a", :offline, context(offline_roster))

    assert unchanged.phase == :telephone_draw
    assert unchanged.current_step == 0
    assert Enum.all?(unchanged.chains, &(length(&1.entries) == 1))
  end

  test "rejects restarts, stale commands, and malformed drawing events" do
    {state, game_roster} = started(["a", "b"])

    assert {:error, :game_in_progress} =
             Telephone.start(state, %{turn_length: 15}, context(game_roster))

    assert {:error, :invalid_command} =
             Telephone.command(state, "a", {:guess, "stale"}, context(game_roster))

    assert {:error, :invalid_command} =
             Telephone.command(state, "a", :submit_drawing, context(game_roster))

    assert {:error, :invalid_draw_event} =
             Telephone.command(state, "a", {:draw, "not a map"}, context(game_roster))

    assert :ignored =
             Telephone.command(
               state,
               "a",
               {:draw, %{"event_type" => "start", "x" => 1}},
               context(game_roster)
             )
  end

  test "players admitted after start spectate and captured snapshots survive removal" do
    {state, game_roster} = started(["a", "b"])
    expanded = %{roster(["a", "b", "s"]) | host_id: "a"}

    {:ok, %{state: state}} =
      Telephone.admit_member(state, expanded.players["s"], context(expanded))

    assert state.participants["s"] == :spectator
    assert Telephone.view(state, "s", expanded).assignment == nil

    assert :ignored ==
             Telephone.command(state, "s", {:draw, %{"event_type" => "clear"}}, context(expanded))

    reveal = %{state | phase: :telephone_reveal, reveal_chain_index: 0, reveal_entry_index: 0}
    prompt = hd(hd(reveal.chains).entries)

    assert {:error, :spectator} =
             Telephone.command(
               reveal,
               "s",
               {:vote, :best_save, prompt.id},
               context(expanded)
             )

    removed_roster = %{
      game_roster
      | players: Map.delete(game_roster.players, "b"),
        player_order: ["a"]
    }

    {:ok, %{state: state}} =
      Telephone.remove_member(state, "b", %{name: "Bob"}, context(removed_roster))

    assert state.player_order == ["a", "b"]
    assert state.players["b"].name == "Bob"
  end

  test "a new match promotes spectators and a removed host transfers reveal control" do
    {state, _game_roster} = started(["a", "b"])
    expanded = %{roster(["a", "b", "s"]) | host_id: "a"}

    {:ok, %{state: state}} =
      Telephone.admit_member(state, expanded.players["s"], context(expanded))

    assert state.participants["s"] == :spectator

    ended = %{state | phase: :game_ended}
    {:ok, %{state: restarted}} = Telephone.start(ended, %{turn_length: 15}, context(expanded))
    assert restarted.player_order == ["a", "b", "s"]
    assert restarted.participants["s"] == :active

    restarted =
      Enum.reduce(restarted.player_order, restarted, fn id, state ->
        prompt = state.prompt_choices |> Map.fetch!(id) |> List.first()

        {:ok, %{state: state}} =
          Telephone.command(state, id, {:select_prompt, prompt}, context(expanded, id))

        state
      end)

    new_roster = %{expanded | players: Map.delete(expanded.players, "a"), host_id: "b"}

    {:ok, %{state: migrated}} =
      Telephone.remove_member(
        %{
          restarted
          | phase: :telephone_reveal,
            reveal_chain_index: 0,
            reveal_entry_index: 0
        },
        "a",
        %{name: "Alice"},
        context(new_roster)
      )

    assert Telephone.view(migrated, "b", new_roster).host_id == "b"
    assert {:ok, _result} = Telephone.command(migrated, "b", :advance_reveal, context(new_roster))
  end

  test "a new host can continue reveal after every original player is removed" do
    {state, game_roster} = started(["a", "b"])
    returned = state |> complete_step(game_roster) |> complete_step(game_roster)

    bob_roster = %{
      game_roster
      | players: Map.delete(game_roster.players, "a"),
        player_order: ["b"],
        host_id: "b"
    }

    {:ok, %{state: returned}} =
      Telephone.remove_member(returned, "a", %{name: "Alice"}, context(bob_roster))

    empty_roster = %{players: %{}, player_order: [], host_id: nil}

    {:ok, %{state: returned}} =
      Telephone.remove_member(returned, "b", %{name: "Bob"}, context(empty_roster))

    sam_roster = %{roster(["s"]) | host_id: "s"}

    {:ok, %{state: returned}} =
      Telephone.admit_member(returned, sam_roster.players["s"], context(sam_roster, "s"))

    assert Telephone.view(returned, "s", sam_roster).host_id == "s"

    assert {:ok, %{state: reveal}} =
             Telephone.command(returned, "s", :start_reveal, context(sam_roster, "s"))

    assert {:ok, _result} =
             Telephone.command(reveal, "s", :advance_reveal, context(sam_roster, "s"))
  end

  test "host paces leak-free reveal, votes can change, and awards finish deterministically" do
    {state, game_roster} = started(["a", "b"])
    state = state |> complete_step(game_roster) |> complete_step(game_roster)
    assert state.phase == :telephone_return
    assert Telephone.view(state, "b", game_roster).reveal == nil

    assert {:error, :not_host} =
             Telephone.command(state, "b", :start_reveal, context(game_roster, "b"))

    {:ok, %{state: state}} =
      Telephone.command(state, "a", :start_reveal, context(game_roster))

    view = Telephone.view(state, "b", game_roster)
    assert length(view.reveal.chain.entries) == 1
    refute inspect(view.reveal) =~ "guess b"

    assert {:error, :not_host} =
             Telephone.command(state, "b", :advance_reveal, context(game_roster, "b"))

    future_drawing = Enum.at(state.chains, 0).entries |> Enum.at(1)

    assert {:error, :entry_not_revealed} =
             Telephone.command(
               state,
               "b",
               {:vote, :worst_drawing, future_drawing.id},
               context(game_roster)
             )

    {:ok, %{state: state}} = Telephone.command(state, "a", :advance_reveal, context(game_roster))

    {:ok, %{state: state}} =
      Telephone.command(
        state,
        "b",
        {:vote, :worst_drawing, future_drawing.id},
        context(game_roster)
      )

    prompt = hd(hd(state.chains).entries)

    assert {:error, :invalid_entry} =
             Telephone.command(
               state,
               "b",
               {:vote, :worst_drawing, prompt.id},
               context(game_roster)
             )

    assert {:error, :invalid_entry} =
             Telephone.command(
               state,
               "b",
               {:vote, :best_save, prompt.id},
               context(game_roster)
             )

    {:ok, %{state: state}} =
      Telephone.command(state, "b", {:vote, :best_save, future_drawing.id}, context(game_roster))

    assert Telephone.view(state, "b", game_roster).vote_counts.best_save == %{
             future_drawing.id => 1
           }

    {:ok, %{state: state}} = Telephone.command(state, "a", :advance_reveal, context(game_roster))
    {:ok, %{state: state}} = Telephone.command(state, "a", :advance_reveal, context(game_roster))
    {:ok, %{state: state}} = Telephone.command(state, "a", :advance_reveal, context(game_roster))
    {:ok, %{state: state}} = Telephone.command(state, "a", :advance_reveal, context(game_roster))
    [_, source_drawing, winning_guess] = Enum.at(state.chains, 1).entries

    {:ok, %{state: state}} =
      Telephone.command(
        state,
        "a",
        {:vote, :derailment, winning_guess.id},
        context(game_roster)
      )

    {:ok, result} = Telephone.command(state, "a", :advance_reveal, context(game_roster))

    assert result.state.phase == :game_ended
    assert {:finished, result.state.final_result} == result.status

    assert_fields(result.state.awards.worst_drawing, %{
      player_id: "a",
      drawing: future_drawing,
      text: prompt.value
    })

    assert_fields(result.state.awards.best_save, %{
      entry: future_drawing,
      drawing: future_drawing,
      text: "guess b"
    })

    assert_fields(result.state.awards.derailment, %{
      entry: winning_guess,
      text: winning_guess.value,
      drawing: source_drawing
    })
  end
end
