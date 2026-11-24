defmodule FlamingoWeb.SpellslingersPlaybackTest do
  use ExUnit.Case, async: true

  alias FlamingoWeb.SpellslingersPlayback, as: Playback

  defp unit(id, hp), do: %{id: id, hp: hp, max_hp: 150, dead: false}

  defp line(n, text, timeline \\ nil, ms \\ nil),
    do: %{n: n, text: text, timeline: timeline, ms: ms}

  # A cast that hits "b" for 40 at 300 ms and knocks it out at 900 ms, over 1500 ms.
  defp cast(id) do
    %{
      id: id,
      duration_ms: 1500,
      events: [
        %{kind: "hit", id: "b", hp: 40, ms: 300},
        %{kind: "crate", id: nil, crate: "c1", ms: 400},
        %{kind: "ko", id: "b", hp: 0, ms: 900}
      ]
    }
  end

  defp texts(playback), do: Enum.map(playback.log, & &1.text)
  defp shown(playback, unit), do: Map.take(Playback.shown(playback, unit), [:hp, :dead])

  # A page that has mounted on a quiet board and then receives the cast's snapshot.
  defp taken do
    before = [unit("a", 150), unit("b", 80)]
    {playback, []} = Playback.take(Playback.new(), [], nil, [line(1, "The duel begins!")], true)

    log = [
      line(3, "B is defeated!", 7, 900),
      line(2, "A uses Mud Pie."),
      line(1, "The duel begins!")
    ]

    Playback.take(playback, before, cast(7), log, false)
  end

  test "a page's first snapshot shows the board and the whole chronicle as they are" do
    log = [line(2, "B is defeated!", 7, 900), line(1, "A uses Mud Pie.")]
    {playback, timers} = Playback.take(Playback.new(), [], cast(7), log, true)

    assert timers == []
    assert Playback.idle?(playback)
    assert texts(playback) == ["B is defeated!", "A uses Mud Pie."]
    assert shown(playback, unit("b", 0)) == %{hp: 0, dead: false}
  end

  test "a new timeline holds the health it touches and its own lines until they play" do
    {playback, timers} = taken()

    refute Playback.idle?(playback)
    # The cast's own line shows at once; the knockout's waits for its moment.
    assert texts(playback) == ["A uses Mud Pie.", "The duel begins!"]
    # The snapshot's board already has "b" at 0, but the HUD still shows what it did.
    assert shown(playback, %{unit("b", 0) | dead: true}) == %{hp: 80, dead: false}
    assert shown(playback, unit("a", 150)) == %{hp: 150, dead: false}
    # An arena that never says it started is given the timeline's length and 5 s more.
    assert timers == [{6500, {7, :unplayed}}]
  end

  test "once the arena starts it, each event and line shows at its own time" do
    {playback, _} = taken()
    {playback, timers} = Playback.start(playback, 7)
    dead = %{unit("b", 0) | dead: true}

    # Every moment is 100 ms behind the arena; the crate changes no health, so it has none.
    assert Enum.map(timers, &elem(&1, 0)) == [400, 1000, 1000, 1600]
    [hit, ko, said, done] = Enum.map(timers, &elem(&1, 1))

    {playback, []} = Playback.moment(playback, 7, elem(hit, 1))
    assert shown(playback, dead) == %{hp: 40, dead: false}

    {playback, []} = Playback.moment(playback, 7, elem(ko, 1))
    assert shown(playback, dead) == %{hp: 0, dead: true}
    refute "B is defeated!" in texts(playback)

    {playback, []} = Playback.moment(playback, 7, elem(said, 1))
    assert hd(texts(playback)) == "B is defeated!"
    refute Playback.idle?(playback)

    {playback, []} = Playback.moment(playback, 7, elem(done, 1))
    assert Playback.idle?(playback)
    # Nothing is held any more: the HUD shows the board as it is.
    assert shown(playback, unit("b", 5)) == %{hp: 5, dead: false}
  end

  test "a timeline starts once, and one never started plays when its wait runs out" do
    {playback, _} = taken()
    {started, timers} = Playback.moment(playback, 7, :unplayed)
    assert length(timers) == 4
    assert {started, []} == Playback.start(started, 7)
    assert {started, []} == Playback.moment(started, 7, :unplayed)
  end

  test "a second timeline waits behind the first, and keeps the health the first has reached" do
    {playback, _} = taken()
    {playback, timers} = Playback.start(playback, 7)
    {playback, []} = Playback.moment(playback, 7, timers |> hd() |> elem(1) |> elem(1))

    second = %{id: 8, duration_ms: 500, events: [%{kind: "land", id: "b", hp: 30, ms: 200}]}

    {playback, [{wait, {8, :unplayed}}]} =
      Playback.take(playback, [unit("b", 0)], second, [], false)

    assert wait == 1500 + 500 + 5000
    assert shown(playback, unit("b", 30)) == %{hp: 40, dead: false}

    {playback, []} = Playback.moment(playback, 7, :done)
    refute Playback.idle?(playback)
    assert shown(playback, unit("b", 30)) == %{hp: 40, dead: false}
  end

  test "a skipped timeline shows its lines at once and holds nothing" do
    {playback, _} = taken()
    playback = Playback.skip(playback, 7)

    assert Playback.idle?(playback)
    assert texts(playback) == ["B is defeated!", "A uses Mud Pie.", "The duel begins!"]
    assert shown(playback, unit("b", 0)) == %{hp: 0, dead: false}
    # Its moments, still on their way, show nothing more.
    event = {:event, %{kind: "hit", id: "b", hp: 40, ms: 300}}
    assert {playback, []} == Playback.moment(playback, 7, event)
  end

  test "a rematch clears the chronicle and what was playing, but not what it has seen" do
    {playback, _} = taken()
    fresh = Playback.rematch(playback)

    assert Playback.idle?(fresh)
    assert fresh.log == []
    # A snapshot repeating the last duel's timeline and lines plays nothing again.
    {again, []} = Playback.take(fresh, [], cast(7), [line(2, "A uses Mud Pie.")], false)
    assert again.log == []
  end
end
