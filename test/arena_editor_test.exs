Code.require_file("../tools/arena/level.exs", __DIR__)

defmodule ArenaEditorTest do
  use ExUnit.Case, async: true

  alias ArenaEditor.Level

  @level %{
    name: "Corner",
    version: 1,
    bounds: [[0, 0], [150, 0], [150, 90], [60, 60], [0, 90]],
    walls: [%{from: [30, 15], to: [45, 45], thickness: 6, material: "glass"}],
    markers: [%{at: [90, 30], kind: "player"}],
    floors: [%{points: [[0, 0], [150, 0], [60, 60]], texture: "carpet"}],
    decals: [%{sprite: "plant", at: [15, 30], angle: 37}]
  }

  test "accepts a concave room with an angled wall and rejects crossing or doubled-back edges" do
    assert :ok = Level.check(Jason.encode!(@level))

    for points <- [
          [[0, 0], [90, 90], [90, 0], [0, 90]],
          [[0, 0], [90, 0], [45, 0], [0, 90]],
          [[0, 0], [90, 0], [90, 0], [0, 90]]
        ] do
      assert "Bounds" <> _ = Level.check(Jason.encode!(%{@level | bounds: points}))
      floor = %{texture: "stone", points: points}
      assert "Check floor" <> _ = Level.check(Jason.encode!(%{@level | floors: [floor]}))
    end
  end

  test "only player markers designate starts, regardless of who fills them" do
    markers = [%{kind: "pickup", at: [120, 45]} | @level.markers]
    assert :ok = Level.check(Jason.encode!(%{@level | markers: markers}))

    for markers <- [
          [],
          [%{kind: "pickup", at: [90, 30]}],
          [%{kind: "weapon", weapon: "pistol", at: [90, 30]}]
        ] do
      assert "Add at least one player start." =
               Level.check(Jason.encode!(%{@level | markers: markers}))
    end

    for kind <- ~w(spawn sentry guard bot) do
      marker = %{kind: kind, at: [90, 30]}
      assert "Check marker" <> _ = Level.check(Jason.encode!(%{@level | markers: [marker]}))
    end
  end

  test "rejects incomplete objects before they replace a working map" do
    wall = %{hd(@level.walls) | to: [30, 15]}
    marker = %{kind: "weapon", at: [90, 30]}
    prop = %{hd(@level.decals) | sprite: "absent"}
    assert "Check wall" <> _ = Level.check(Jason.encode!(%{@level | walls: [wall]}))
    assert "Check marker" <> _ = Level.check(Jason.encode!(%{@level | markers: [marker]}))
    assert "Check prop" <> _ = Level.check(Jason.encode!(%{@level | decals: [prop]}))
  end
end
