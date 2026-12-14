defmodule Flamingo.GameModes.Arena.NavigationTest do
  use ExUnit.Case, async: true

  alias Flamingo.GameModes.Arena.Navigation

  test "hunters cannot wrap across rows or cut corners and can use newly opened gaps" do
    layout = %{width: 150, height: 90, cells: %{0 => [{2, 0}, {2, 2}], 1 => [{2, 1}]}}
    closed = Navigation.grid(layout, [{:wall, 0}, {:door, 1}])
    open = Navigation.grid(layout, [{:wall, 0}])

    refute Navigation.step({1, 0}, Navigation.field({4, 1}, closed))

    field = Navigation.field({4, 1}, open)
    assert {1, 1} = Navigation.step({1, 0}, field)
    assert {2, 1} = Navigation.step({1, 1}, field)
    assert {3, 1} = Navigation.step({2, 1}, field)
  end
end
