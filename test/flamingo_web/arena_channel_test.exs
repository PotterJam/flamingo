defmodule FlamingoWeb.ArenaChannelTest do
  use ExUnit.Case, async: true

  import Phoenix.ChannelTest

  alias Flamingo.{Rooms, RoomSupervisor}

  @endpoint FlamingoWeb.Endpoint

  test "numbers too large for the simulation never reach the room" do
    room_id = "test-#{System.unique_integer([:positive])}"
    {:ok, ^room_id} = RoomSupervisor.start_room(room_id)
    {:ok, token, _} = Rooms.join(room_id, "Alice")
    {:ok, _} = Rooms.connect(room_id, token)
    :ok = Flamingo.TestGames.start_game(room_id, %{game_mode: :arena, map: "twilight_tower"})

    {:ok, _, socket} =
      FlamingoWeb.ArenaSocket
      |> socket("alice", %{})
      |> subscribe_and_join("arena:" <> room_id, %{"token" => token})

    Process.unlink(socket.channel_pid)
    ref = Process.monitor(socket.channel_pid)

    input = %{
      "seq" => 1,
      "x" => 0,
      "y" => 0,
      "aim" => Integer.pow(10, 400),
      "fire" => true,
      "throw" => false,
      "toss" => false,
      "dash" => false,
      "reload" => false,
      "weapon" => "pistol",
      "view_tick" => 0
    }

    ExUnit.CaptureLog.capture_log(fn ->
      push(socket, "input", input)
      assert_receive {:DOWN, ^ref, :process, _, {:function_clause, _}}, 5_000
    end)
  end
end
