defmodule FlamingoWeb.HomeLiveTest do
  use FlamingoWeb.ConnCase, async: true

  import Phoenix.LiveViewTest
  import Flamingo.AccountsFixtures

  alias Flamingo.{Accounts, Rooms, RoomSupervisor, SavedLobbies}

  test "signed-in avatar changes persist across mounts including changing back", %{conn: conn} do
    user = user_fixture()
    conn = log_in_user(conn, user)
    {:ok, view, _} = live(conn, ~p"/")

    render_hook(view, "save_avatar", %{avatar: %{"head" => 3, "body" => 1}})
    render_hook(view, "save_avatar", %{avatar: %{"head" => 0, "body" => 2}})
    assert Flamingo.Repo.get!(Accounts.User, user.id).avatar["head"] == 0
    assert Flamingo.Repo.get!(Accounts.User, user.id).avatar["body"] == 2

    {:ok, restored, _} = live(conn, ~p"/")
    assert has_element?(restored, "#avatar-body-input[value='2']")
    assert has_element?(restored, "#avatar-customizer[data-saved-avatar='true']")
  end

  test "signed-in players get the name they last played under prefilled", %{conn: conn} do
    conn = log_in_user(conn, user_fixture())
    room_id = "home-#{System.unique_integer([:positive])}"
    {:ok, ^room_id} = RoomSupervisor.start_room(room_id)

    {:ok, view, _} = live(conn, ~p"/")
    assert has_element?(view, "#name-input[value='']")

    view |> form("#lobby-form", lobby: %{name: " Sam ", room_code: ""}) |> render_submit()
    assert_redirect(view)

    {:ok, view, _} = live(conn, ~p"/")
    assert has_element?(view, "#name-input[value='Sam']")

    view
    |> form("#lobby-form", lobby: %{name: "Samantha", room_code: room_id})
    |> render_submit()

    assert_redirect(view)

    {:ok, view, _} = live(conn, ~p"/")

    view
    |> form("#lobby-form", lobby: %{name: "Typo", room_code: "no-such-room"})
    |> render_submit()

    assert has_element?(view, "#lobby-error", "Room not found")

    {:ok, view, _} = live(conn, ~p"/")
    assert has_element?(view, "#name-input[value='Samantha']")
  end

  test "guest cannot save an avatar to someone else's account", %{conn: conn} do
    user = user_fixture()
    {:ok, view, _} = live(conn, ~p"/")
    render_hook(view, "save_avatar", %{avatar: %{"head" => 3}, user_id: user.id})
    assert Flamingo.Repo.get!(Accounts.User, user.id).avatar == nil
  end

  test "submitting the lobby form joins when a room name is present", %{conn: conn} do
    room_id = "home-#{System.unique_integer([:positive])}"
    {:ok, ^room_id} = RoomSupervisor.start_room(room_id)

    {:ok, view, _html} = live(conn, ~p"/")

    view
    |> form("#lobby-form", lobby: %{name: "Alice", room_code: room_id})
    |> render_submit()

    {path, _flash} = assert_redirect(view)
    uri = URI.parse(path)

    assert uri.path == ~p"/game/#{room_id}"
    assert %{"resume_token" => resume_token} = URI.decode_query(uri.query)
    assert resume_token != ""

    assert {:ok, _state} = Rooms.connect(room_id, resume_token)
  end

  test "submitting the lobby form creates when room name is empty", %{conn: conn} do
    {:ok, view, _html} = live(conn, ~p"/")

    drawing =
      Jason.encode!([
        %{path: "M 30 20 L 45 35", width: 2},
        %{path: "M 60 40 L 85 50", width: 10}
      ])

    view
    |> form("#lobby-form", lobby: %{name: "Alice", room_code: ""})
    |> render_submit(%{lobby: %{head_drawing: drawing, accessory: 1}})

    {path, _flash} = assert_redirect(view)
    uri = URI.parse(path)

    assert uri.path =~ ~r(^/game/.+)
    assert %{"resume_token" => resume_token} = URI.decode_query(uri.query)
    assert resume_token != ""

    {:ok, lobby, _html} = live(conn, path)

    assert has_element?(
             lobby,
             "[id^='lobby-player-row-'] [data-avatar-part-root='head'] path[stroke-width='2'][d='M 30 20 L 45 35']"
           )

    assert has_element?(
             lobby,
             "[id^='lobby-player-row-'] [data-avatar-part-root='head'] path[stroke-width='10'][d='M 60 40 L 85 50']"
           )

    assert has_element?(
             lobby,
             "[id^='lobby-player-row-'] [data-avatar-part-root='head'] [data-avatar-accessory][transform='translate(57.5 23.0) rotate(0) scale(0.79)']"
           )
  end

  describe "saved lobby links" do
    setup do
      room_id = "home-saved-#{System.unique_integer([:positive])}"
      name = "crew-#{System.unique_integer([:positive])}"
      {:ok, ^room_id} = RoomSupervisor.start_room(room_id)
      {:ok, token, _} = Rooms.join(room_id, "Alice")
      {:ok, _} = Rooms.connect(room_id, token)
      {:ok, _} = SavedLobbies.save_room(user_scope_fixture(), room_id, %{name: name})
      %{room_id: room_id, name: name}
    end

    test "join the lobby's running room as a guest", %{conn: conn, room_id: room_id, name: name} do
      {:ok, view, _html} = live(conn, ~p"/saved-lobby/#{String.upcase(name)}")
      refute has_element?(view, "#create-room-button")

      view |> form("#lobby-form", lobby: %{name: "Bob"}) |> render_submit()
      {path, _flash} = assert_redirect(view)
      assert path =~ "/game/#{room_id}?resume_token="
    end

    test "show members who is online in the lobby as it changes", %{
      conn: conn,
      room_id: room_id,
      name: name
    } do
      user = user_fixture()
      :ok = SavedLobbies.record_member(user_scope_fixture(user), name)
      {:ok, view, _html} = live(log_in_user(conn, user), ~p"/")

      presence = "#my-saved-lobby-#{name}-presence"
      assert has_element?(view, presence, "1 in the lobby")
      assert has_element?(view, "#{presence} [aria-label='Alice']")

      :ok = Rooms.leave(room_id)
      refute has_element?(view, presence)
    end

    test "send unknown names home with an explanation", %{conn: conn} do
      assert {:error, {:live_redirect, %{to: "/", flash: flash}}} =
               live(conn, ~p"/saved-lobby/nobody-saved-this")

      assert flash["error"] =~ "doesn't exist"
    end
  end
end
