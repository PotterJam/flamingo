defmodule Flamingo.GameModes.Arena.BotMovement do
  alias Flamingo.GameModes.Arena.{Geometry, Level, Navigation, Pickups, Rules}
  import Geometry, only: [distance: 2]
  import Flamingo.GameModes.Arena.Strikes, only: [is_melee: 1]

  @steps (for i <- 0..7 do
            angle = i * :math.pi() / 4
            {96 * :math.cos(angle), 96 * :math.sin(angle)}
          end)

  def choose(state, me, target, plan, lead, route) do
    pickup =
      Enum.find(state.pickups.active, fn item ->
        distance(me, item) <= 160 and Pickups.collect(item, me) != nil and
          Rules.clear?(me, item, state.level.walls, :movement)
      end)

    cond do
      pickup -> {toward(me, pickup), nil}
      plan == :waiting and match?({:roam, _, _, _}, route) -> roam(state, me, route)
      plan == :waiting -> {{0, 0}, nil}
      me.reloading > 0 -> retreat(state, me, target, route)
      target && is_melee(me.weapon) -> charge(state, me, target, route)
      target && plan == :blocked -> flank(state, me, target, route)
      target -> fight(state, me, target, route)
      lead -> track(state, me, lead, route)
      match?({:roam, %{player: _}, _, _}, route) -> roam(state, me, nil)
      true -> roam(state, me, route)
    end
  end

  defp retreat(state, me, target, route) do
    case route do
      {:cover, point, until} when state.tick < until or is_nil(target) ->
        {toward(me, point), route}

      _ when is_nil(target) ->
        {{0, 0}, nil}

      _ ->
        point = position(me, target, state.level.walls, :cover)
        {toward(me, point), {:cover, point, state.tick + 12}}
    end
  end

  defp charge(state, me, target, route) do
    cond do
      not Rules.clear?(me, target, state.level.walls, :movement) ->
        flank(state, me, target, route)

      distance(me, target) <= 50 ->
        {{0, 0}, nil}

      true ->
        {toward(me, target), nil}
    end
  end

  defp flank(state, me, target, {:flank, next, until} = route) when state.tick < until do
    if distance(me, next) < 5,
      do: step(state, me, target, :flank),
      else: {toward(me, next), route}
  end

  defp flank(state, me, target, _), do: step(state, me, target, :flank)

  defp fight(state, me, _target, {:fight, point, until} = route) when state.tick < until,
    do: {toward(me, point), route}

  defp fight(state, me, target, _) do
    point = position(me, target, state.level.walls, :fight)
    {toward(me, point), {:fight, point, state.tick + 12}}
  end

  defp position(me, target, walls, mode) do
    options =
      for {dx, dy} <- @steps,
          not Enum.any?(walls, fn {p, _} -> Geometry.contact(me, dx, dy, p, Rules.radius()) end),
          do: %{x: me.x + dx, y: me.y + dy}

    Enum.max_by([me | options], fn point ->
      {limit, _} = Rules.trace(point, target.x - point.x, target.y - point.y, walls)
      range = distance(point, target)

      case mode do
        :cover -> {limit < 1, limit < 1 and not Rules.sees?(target, point, walls), range}
        :fight -> {limit >= 1, -abs(range - 250)}
      end
    end)
  end

  defp track(state, me, lead, {:roam, lead, _, _} = route), do: roam(state, me, route)

  defp track(state, me, lead, route) do
    case step(state, me, lead, :roam) do
      {_, nil} -> roam(state, me, route)
      found -> found
    end
  end

  defp roam(state, me, {:roam, goal, next, until} = route) when state.tick < until do
    cond do
      distance(me, goal) < 40 -> roam(state, me, nil)
      distance(me, next) < 5 -> step(state, me, goal, :roam)
      true -> {toward(me, next), route}
    end
  end

  defp roam(state, me, _) do
    goal = state.level.layout.spawns |> Enum.reject(&(distance(me, &1) < 40)) |> Enum.random()
    step(state, me, goal, :roam)
  end

  defp step(state, me, goal, mode) do
    field = Navigation.field(Level.cell_of(goal), state.level.grid)

    case Navigation.step(Level.cell_of(me), field) do
      nil ->
        {{0, 0}, nil}

      cell ->
        next = Level.centre(cell)
        until = state.tick + 15
        route = if mode == :roam, do: {:roam, goal, next, until}, else: {:flank, next, until}
        {toward(me, next), route}
    end
  end

  defp toward(me, point) do
    if distance(me, point) < 5, do: {0, 0}, else: {point.x - me.x, point.y - me.y}
  end
end
